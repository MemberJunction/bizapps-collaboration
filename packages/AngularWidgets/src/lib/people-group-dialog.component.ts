import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UUIDsEqual } from '@memberjunction/global';
import type { SpaceMemberModel } from './types';
import { CollabDialogComponent } from './dialog.component';
import { PeopleTitleOf, type CollabPeoplePersonDetail, type CollabPeopleSubTeam, type CollabPeopleSubTeamSave } from './space-people.component';

/** New sub-team / Edit <sub-team>: a name and the people in it, picked from both sides of the space. */
@Component({
  selector: 'mjc-people-group-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CollabDialogComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" [Title]="Group ? 'Edit ' + Group.name : 'New sub-team'" (Closed)="Closed.emit()" (Submitted)="OnSave()">
      <div class="form-field"><label for="grp-n">Name</label><input class="input" id="grp-n" data-testid="group-name" required maxlength="40" placeholder="e.g., Power Users" autofocus [(ngModel)]="name"></div>
      <fieldset class="col" style="gap:var(--mj-space-1-5);border:0;padding:0;margin:0"><legend class="fw6 t-sm" style="padding:0;margin-bottom:var(--mj-space-1)">{{ FirmName }}</legend>@for (p of Staff; track p.id) {<label class="row t-sm" style="cursor:pointer"><input #box type="checkbox" name="grp-m" [value]="p.userId" [attr.data-testid]="'group-member-' + p.id" [checked]="IsPicked(p)" (change)="Toggle(p, box.checked)"><span>{{ p.name }}@if (TitleOf(p); as title) {&ngsp;<span class="muted">· {{ title }}</span>}</span></label>}</fieldset>
      @if (Outside.length) {<fieldset class="col" style="gap:var(--mj-space-1-5);border:0;padding:0;margin:0"><legend class="fw6 t-sm" style="padding:0;margin-bottom:var(--mj-space-1)">{{ ClientOrgName }}</legend>@for (p of Outside; track p.id) {<label class="row t-sm" style="cursor:pointer"><input #box type="checkbox" name="grp-m" [value]="p.userId" [attr.data-testid]="'group-member-' + p.id" [checked]="IsPicked(p)" (change)="Toggle(p, box.checked)"><span>{{ p.name }}@if (TitleOf(p); as title) {&ngsp;<span class="muted">· {{ title }}</span>}</span></label>}</fieldset>}
      <p class="t-xs muted">A sub-team is a mailing group. It does not change what anyone can see.</p>
      <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="group-save">Save sub-team</button>@if (Group) {<button type="button" class="btn danger-outline sm" data-testid="group-delete" (click)="OnDelete()">Delete</button>}<button type="button" class="btn sm" style="margin-left:auto" (click)="dlg.Close()">Cancel</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabPeopleGroupDialogComponent implements OnInit {
  /** The sub-team to edit, or null for a new one. */
  @Input() Group: CollabPeopleSubTeam | null = null;
  @Input() Members: ReadonlyArray<SpaceMemberModel> = [];
  @Input() PersonDetails: ReadonlyArray<CollabPeoplePersonDetail> = [];
  @Input() FirmName = '';
  @Input() ClientOrgName = '';

  @Output() Saved = new EventEmitter<CollabPeopleSubTeamSave>();
  @Output() Deleted = new EventEmitter<CollabPeopleSubTeam>();
  @Output() Closed = new EventEmitter<void>();

  @ViewChild(CollabDialogComponent) private dialog?: CollabDialogComponent;

  public name = '';
  private picked: string[] = [];

  public ngOnInit(): void {
    this.name = this.Group?.name ?? '';
    this.picked = [...(this.Group?.memberUserIds ?? [])];
  }

  public get Staff(): SpaceMemberModel[] {
    return this.Members.filter((m) => m.status === 'Active' && m.band === 'Team');
  }

  public get Outside(): SpaceMemberModel[] {
    return this.Members.filter((m) => m.status === 'Active' && m.band === 'Shared');
  }

  public TitleOf(m: SpaceMemberModel): string {
    return PeopleTitleOf(this.PersonDetails, m);
  }

  public IsPicked(m: SpaceMemberModel): boolean {
    return this.picked.some((id) => UUIDsEqual(id, m.userId));
  }

  public Toggle(m: SpaceMemberModel, on: boolean): void {
    this.picked = this.picked.filter((id) => !UUIDsEqual(id, m.userId));
    if (on) this.picked.push(m.userId);
  }

  public OnSave(): void {
    const name = this.name.trim();
    if (!name) return;
    // Only people still in the space: a member who left drops out of the group when it is saved.
    const memberUserIds = [...this.Staff, ...this.Outside].filter((m) => this.IsPicked(m)).map((m) => m.userId);
    this.Saved.emit({ id: this.Group?.id ?? null, name, memberUserIds });
    this.dialog?.Close();
  }

  public OnDelete(): void {
    if (!this.Group) return;
    this.Deleted.emit(this.Group);
    this.dialog?.Close();
  }
}

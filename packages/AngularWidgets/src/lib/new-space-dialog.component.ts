import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { TileIconOf, TileTintOf, type TileTint } from './ui-helpers';

/** One kind of space a person may start. */
export interface NewSpaceTypeOption {
  id: string;
  name: string;
  description: string;
  iconClass: string;
  color: string;
  imageUrl?: string | null;
}

/** One space the new space may go inside, for the "Inside" choice. */
export interface NewSpaceParentOption {
  id: string;
  /** What the choice shows, such as "Northwind / Discovery". */
  name: string;
}

export interface NewSpaceSubmitPayload {
  typeId: string;
  name: string;
  description: string;
  /** D22, for a sub-space: whether its members come from the parent. Absent for a top-level space. */
  inheritsMembership?: boolean;
  /** Optional customized icon class overriding the space type default. */
  iconClass?: string;
  /** Optional customized accent color overriding the space type default. */
  color?: string;
  /** Optional square avatar/logo URL or 128x128 WebP data URI. */
  imageUrl?: string | null;
  /** The "Inside" choice when the host offered `ParentOptions`: a parent's id, or null for a top-level space. Absent otherwise. */
  parentId?: string | null;
}

/**
 * The dialog that starts a space: its name, its kind, where it goes, and who starts with a seat.
 *
 * A kind that keeps its own details (a space type with a subtype) has them drawn by the host and projected into the
 * `[mjcDetails]` slot, after the dialog's own fields, so this widget knows nothing about entities or forms. The host answers
 * `TypeSelected` by making the draft, then sets `SelectedTypeId`, `HasDetails` and `DetailsTitle`; it holds the primary
 * action off (`DetailsIncomplete`) until they are filled in. The first kind is chosen when the dialog opens.
 */
@Component({
  selector: 'mjc-new-space-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent, CollabIconComponent],
  template: `
    <mjc-dlg Mode="modal" Title="New space" data-testid="new-space-dialog" [Locked]="IsSubmitting" (Closed)="onCancel()" (Submitted)="onSubmit()">
      <div class="form-field">
        <label for="ns-n">Name</label>
        <input
          #nameInput
          class="input"
          id="ns-n"
          required
          autofocus
          maxlength="255"
          data-testid="new-space-name"
          [value]="name"
          [disabled]="IsSubmitting"
          (input)="name = nameInput.value"
        />
      </div>
      @if (Types.length === 0) {
        <p class="t-sm muted" data-testid="new-space-no-types">There is no kind of space you can start.</p>
      } @else {
        <div class="cols even" style="gap:var(--mj-space-2)">
          @for (type of Types; track type.id) {
            <label class="opt" [attr.data-testid]="'new-space-type-' + type.id">
              <input
                type="radio"
                name="ns-t"
                [value]="type.id"
                [checked]="isSelectedType(type.id)"
                [disabled]="IsSubmitting"
                (change)="onSelectType(type.id)"
              />
              <span [class]="'tile ' + tintOf(type) + ' sm'">
                @if (type.imageUrl) {
                  <img [src]="type.imageUrl" alt="" />
                } @else {
                  <mjc-icon [Name]="iconOf(type)" />
                }
              </span>
              <span><span class="fw6 t-sm" style="display:block">{{ type.name }}</span><span class="t-xs muted">{{ type.description }}</span></span>
            </label>
          }
        </div>
      }
      <div class="form-field">
        <label for="ns-p">Inside</label>
        <select #parentSelect class="select" id="ns-p" data-testid="new-space-parent" [disabled]="IsSubmitting" (change)="onSelectParent(parentSelect.value)">
          @if (ParentOptions.length) {
            @for (parent of ParentOptions; track parent.id) {
              <option [value]="parent.id" [selected]="isSelectedParent(parent.id)">{{ parent.name }}</option>
            }
            <option value="" [selected]="selectedParentId === null">Top-level space</option>
          } @else if (ParentName) {
            <option value="">{{ ParentName }}</option>
          } @else {
            <option value="">Top-level space</option>
          }
        </select>
      </div>
      <div class="col" style="gap:var(--mj-space-1-5)">
        <span class="fw6 t-sm">Who starts with a seat?</span>
        <label class="row t-sm" style="cursor:pointer"><input type="radio" name="ns-s" value="sealed" data-testid="new-space-seat-sealed" [checked]="seat === 'sealed'" [disabled]="IsSubmitting" (change)="seat = 'sealed'" /> Only people I add (Sealed)</label>
        <label class="row t-sm" style="cursor:pointer"><input type="radio" name="ns-s" value="inherit" data-testid="new-space-seat-inherit" [checked]="seat === 'inherit'" [disabled]="IsSubmitting" (change)="seat = 'inherit'" /> Inherit everyone from parent space</label>
      </div>
      @if (HasDetails) {
        <div class="form-field" data-testid="new-space-details">
          <span class="fw6 t-sm">{{ DetailsTitle || 'Details' }}</span>
          <ng-content select="[mjcDetails]" />
        </div>
      }
      @if (ErrorMessage) {
        <p class="t-sm late" role="alert" data-testid="new-space-error">{{ ErrorMessage }}</p>
      }
      <ng-container ngProjectAs="[dlgFoot]">
        <button type="submit" class="btn primary sm" data-testid="new-space-create" [disabled]="!canSubmit">Create space</button>
        <button type="button" class="btn sm" data-testid="new-space-cancel" [disabled]="IsSubmitting" (click)="onCancel()">Cancel</button>
      </ng-container>
    </mjc-dlg>
  `,
  // The shared sheet has no rule for a picture inside a space tile; this one fits it to the tile.
  styles: [':host { display: contents; }', '.tile > img { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }'],
})
export class CollabNewSpaceDialogComponent implements OnInit {
  /** The kinds this person may start, in the order to show. */
  @Input() public Types: readonly NewSpaceTypeOption[] = [];
  @Input() public SelectedTypeId = '';
  /** The selected kind keeps details of its own: the host has put them in the `[mjcDetails]` slot. */
  @Input() public HasDetails = false;
  @Input() public DetailsTitle = '';
  /** The details the kind requires aren't filled in yet. */
  @Input() public DetailsIncomplete = false;
  @Input() public ErrorMessage = '';
  /** The parent's name when the dialog makes a sub-space of a parent the host chose; empty for a top-level space. */
  @Input() public ParentName = '';
  /** The spaces the new space may go inside. Empty: "Inside" shows only the host's choice (`ParentName`, or top-level). */
  @Input() public ParentOptions: readonly NewSpaceParentOption[] = [];

  /** Which of `ParentOptions` starts chosen; null chooses "Top-level space". */
  @Input()
  public set ParentId(value: string | null) {
    this.selectedParentId = value;
  }
  public get ParentId(): string | null {
    return this.selectedParentId;
  }

  @Input()
  public set IsSubmitting(value: boolean) {
    const ended = this.submitting && !value;
    this.submitting = value;
    // When a submit ends the controls come back on, and the name takes the focus again so a refusal is ready to fix.
    if (ended) Promise.resolve().then(() => this.nameInputElement?.nativeElement.focus());
  }
  public get IsSubmitting(): boolean {
    return this.submitting;
  }

  @Output() public CancelRequested = new EventEmitter<void>();
  @Output() public TypeSelected = new EventEmitter<string>();
  @Output() public SubmitRequested = new EventEmitter<NewSpaceSubmitPayload>();
  /** The "Inside" choice changed: a parent's id, or null for a top-level space. The host may offer other kinds under it. */
  @Output() public ParentSelected = new EventEmitter<string | null>();

  @ViewChild('nameInput') private nameInputElement?: ElementRef<HTMLInputElement>;

  public name = '';
  /** Who starts with a seat: only the people the creator adds, or everyone in the parent. */
  public seat: 'sealed' | 'inherit' = 'sealed';
  public selectedParentId: string | null = null;
  private submitting = false;

  /** The design opens with the first kind chosen. */
  public ngOnInit(): void {
    if (!this.SelectedTypeId && this.Types.length > 0) this.TypeSelected.emit(this.Types[0].id);
  }

  public get trimmedName(): string {
    return this.name.trim();
  }

  /** The name is checked by the field itself (`required`) and again on submit. */
  public get canSubmit(): boolean {
    return !!this.SelectedTypeId && !this.DetailsIncomplete && !this.IsSubmitting;
  }

  private get hasParent(): boolean {
    return this.ParentOptions.length > 0 ? this.selectedParentId !== null : !!this.ParentName;
  }

  public isSelectedType(typeId: string): boolean {
    return !!this.SelectedTypeId && UUIDsEqual(typeId, this.SelectedTypeId);
  }

  public isSelectedParent(parentId: string): boolean {
    return this.selectedParentId !== null && UUIDsEqual(parentId, this.selectedParentId);
  }

  public tintOf(type: NewSpaceTypeOption): TileTint {
    return TileTintOf(type.name);
  }

  public iconOf(type: NewSpaceTypeOption): CollabIconName {
    return TileIconOf(type.name);
  }

  public onSelectType(typeId: string): void {
    if (this.IsSubmitting || this.isSelectedType(typeId)) return;
    this.TypeSelected.emit(typeId);
  }

  public onSelectParent(value: string): void {
    if (this.ParentOptions.length === 0) return;
    this.selectedParentId = value || null;
    this.ParentSelected.emit(this.selectedParentId);
  }

  public onCancel(): void {
    if (this.IsSubmitting) return;
    this.CancelRequested.emit();
  }

  public onSubmit(): void {
    if (!this.canSubmit || !this.trimmedName) return;
    this.SubmitRequested.emit({
      typeId: this.SelectedTypeId,
      name: this.trimmedName,
      description: '',
      ...(this.hasParent ? { inheritsMembership: this.seat === 'inherit' } : {}),
      ...(this.ParentOptions.length > 0 ? { parentId: this.selectedParentId } : {}),
    });
  }
}

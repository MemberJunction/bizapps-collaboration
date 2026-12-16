import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { TileIconOf, TileTintOf, type TileTint } from './ui-helpers';

/** One space entry rendered inside the Space Switcher popover. */
export interface CollabSpaceSwitcherItem {
  id: string;
  name: string;
  parentId?: string | null;
  level?: 0 | 1 | 2;
  iconClass?: string;
  color?: string;
  imageUrl?: string | null;
  isStarred?: boolean;
  hasActivity?: boolean;
  unreadCount?: number;
  /** How many things in this space need the viewer: the row shows the need mark when it is above zero. */
  needsCount?: number;
  isSealed?: boolean;
  status?: 'Active' | 'Paused' | 'Closed' | string;
  spaceType?: string;
}

/** One listed row: a space and how deep it sits under the spaces listed above it. */
interface SwitcherRow {
  item: CollabSpaceSwitcherItem;
  depth: number;
}

/** Below this width of the `.mjc-ui` surface the switcher opens as a modal instead of a popover (the design's phone breakpoint). */
const NARROW_SURFACE_PX = 720;
/** The design's popover width. */
const POPOVER_WIDTH_PX = 340;
/** Gap the design keeps between the popover and the viewport edges. */
const VIEWPORT_MARGIN_PX = 8;
/** Gap the design keeps between the trigger and the popover. */
const ANCHOR_GAP_PX = 6;
/** Left padding of a row, plus this much per level of nesting (the design's tree indent). */
const ROW_BASE_PAD_PX = 8;
const ROW_INDENT_PX = 16; // one level of nesting

/**
 * The space switcher in the space strip: the current space's tile and name as a button that opens the list of the viewer's
 * spaces (find a space, Starred, All spaces as a tree). On a wide surface the list is a native popover under the button; on a
 * phone it is a modal titled "Spaces". `Open()` opens the modal without the button.
 */
@Component({
  selector: 'mjc-space-switcher-popover',
  standalone: true,
  imports: [NgTemplateOutlet, CollabDialogComponent, CollabIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      #trigger
      type="button"
      class="space-switcher-btn"
      data-testid="space-switcher-trigger"
      aria-haspopup="dialog"
      title="Switch space"
      (pointerdown)="OnTriggerPointerDown()"
      (click)="TogglePopover($event)"
    >
      <span [class]="'tile ' + TintOf(ResolvedCurrentSpaceType) + ' md'" aria-hidden="true">
        @if (ResolvedCurrentSpaceImageUrl) {
          <img [src]="ResolvedCurrentSpaceImageUrl" alt="" />
        } @else {
          <mjc-icon [Name]="IconOf(ResolvedCurrentSpaceType)" />
        }
      </span>
      <span class="ellipsis" style="max-width:260px">{{ ResolvedCurrentSpaceName }}</span>
      <span class="chev"><mjc-icon Name="down" /></span>
    </button>

    <div #pop id="pop" popover="auto" data-testid="space-switcher-popover" (toggle)="OnPopoverToggle($event)">
      @if (Mode === 'popover') {
        <div style="padding:var(--mj-space-2-5);border-bottom:1px solid var(--mj-border-subtle)">
          <input
            #popFilter
            class="input"
            id="sp-pop-q"
            style="width:100%"
            data-testid="switcher-filter-input"
            aria-label="Find a space"
            autofocus
            [placeholder]="FilterPlaceholder"
            [value]="FilterQuery"
            (input)="OnFilterQueryChange(popFilter.value)"
          />
        </div>
        <div id="sp-pop-list" style="padding:var(--mj-space-1-5);max-height:360px;overflow-y:auto">
          <ng-container [ngTemplateOutlet]="spaceList" />
        </div>
        <div style="padding:var(--mj-space-2) var(--mj-space-2-5);border-top:1px solid var(--mj-border-subtle);background:var(--mj-bg-surface-card);display:flex;justify-content:space-between;align-items:center">
          @if (HasHome) {
            <button type="button" class="btn ghost sm" data-testid="switcher-home-btn" (click)="OnHome()"><mjc-icon Name="home" /><span>Home</span></button>
          } @else {
            <span></span>
          }
          @if (CanCreateSpace) {
            <button type="button" class="btn sm" data-testid="switcher-new-space-btn" (click)="OnNewSpace()"><mjc-icon Name="plus" /><span>New space</span></button>
          }
        </div>
      }
    </div>

    @if (Mode === 'sheet') {
      <mjc-dlg Mode="modal" Title="Spaces" data-testid="space-switcher-sheet" (Closed)="OnSheetClosed()">
        <div class="sp-sheet">
          <input
            #sheetFilter
            class="input"
            id="sp-pop-q"
            style="width:100%"
            data-testid="switcher-filter-input"
            aria-label="Find a space"
            [placeholder]="FilterPlaceholder"
            [value]="FilterQuery"
            (input)="OnFilterQueryChange(sheetFilter.value)"
          />
          <div id="sp-pop-list"><ng-container [ngTemplateOutlet]="spaceList" /></div>
        </div>
        <ng-container ngProjectAs="[dlgFoot]">
          @if (CanCreateSpace) {
            <button type="button" class="btn sm" data-testid="switcher-new-space-btn" (click)="OnNewSpace()"><mjc-icon Name="plus" /><span>New space</span></button>
          }
          <button type="button" class="btn primary sm" style="margin-left:auto" data-testid="switcher-close-btn" (click)="ClosePopover()">Close</button>
        </ng-container>
      </mjc-dlg>
    }

    <ng-template #spaceList>
      @if (FilteredStarredSpaces.length && !HasQuery) {
        <div class="rail-head" data-testid="switcher-starred-section"><span>Starred</span></div>
        @for (space of FilteredStarredSpaces; track space.id) {
          <ng-container [ngTemplateOutlet]="spaceRow" [ngTemplateOutletContext]="{ $implicit: space, depth: 0, testid: 'switcher-starred-' + space.id }" />
        }
      }
      <div class="rail-head" style="margin-top:var(--mj-space-1)" data-testid="switcher-all-label"><span>All spaces ({{ FilteredAllSpaces.length }})</span></div>
      @for (row of ListedRows; track row.item.id) {
        <ng-container [ngTemplateOutlet]="spaceRow" [ngTemplateOutletContext]="{ $implicit: row.item, depth: row.depth, testid: 'switcher-space-' + row.item.id }" />
      }
      @if (!FilteredAllSpaces.length) {
        <p class="t-sm muted" style="padding:var(--mj-space-2)" data-testid="switcher-empty">No matching spaces.</p>
      }
    </ng-template>

    <ng-template #spaceRow let-space let-depth="depth" let-testid="testid">
      <button
        type="button"
        class="rail-item"
        [style.padding]="RowPadding(depth)"
        [attr.aria-current]="IsCurrentSpace(space.id) ? 'page' : null"
        [attr.data-testid]="testid"
        (click)="OnSelectSpace(space.id)"
      >
        <span class="rail-l">
          <span [class]="'tile ' + TintOf(space.spaceType) + ' sm'" aria-hidden="true">
            @if (space.imageUrl) {
              <img [src]="space.imageUrl" alt="" />
            } @else {
              <mjc-icon [Name]="IconOf(space.spaceType)" />
            }
          </span>
          <span class="rail-lbl">{{ space.name }}</span>
        </span>
        <span class="row" style="gap:var(--mj-space-1-5);flex:none">
          @if (space.isSealed && IsStaff) {
            <span class="muted" [attr.data-testid]="'switcher-sealed-' + space.id"><mjc-icon Name="eyeOff" /></span>
          }
          @if (StatusOf(space) === 'Paused') {
            <span class="st-mark paused" [attr.data-testid]="'switcher-status-' + space.id"><mjc-icon Name="pause" />Paused</span>
          } @else if (StatusOf(space) !== 'Active') {
            <span class="st-mark closed" [attr.data-testid]="'switcher-status-' + space.id"><mjc-icon Name="archive" />{{ StatusOf(space) }}</span>
          } @else if (NeedsOf(space)) {
            <span class="unread-dot" [attr.data-testid]="'switcher-needs-' + space.id" [title]="NeedsLabel(space)"></span><span class="sr">{{ NeedsLabel(space) }}</span>
          } @else if (HasActivityDot(space)) {
            <span class="unread-dot" title="Unread" [attr.data-testid]="'switcher-activity-' + space.id"></span><span class="sr">Unread</span>
          }
        </span>
      </button>
    </ng-template>
  `,
  // The shared sheet has no rule for a picture inside a space tile; this one fits it to the tile.
  styles: [':host { display: contents; }', '.tile > img { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }'],
})
export class CollabSpaceSwitcherPopoverComponent implements AfterViewInit {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('trigger', { static: true }) private triggerRef!: ElementRef<HTMLButtonElement>;
  @ViewChild('pop', { static: true }) private popRef!: ElementRef<HTMLElement>;

  @Input() public Spaces: readonly CollabSpaceSwitcherItem[] = [];
  @Input() public CurrentSpaceId: string | null = null;
  @Input() public CurrentSpaceName = 'Spaces';
  /** The current space's type name: picks the trigger tile's tint and icon. Empty uses the matching entry of `Spaces`. */
  @Input() public CurrentSpaceTypeName = '';
  /** The current space's picture for the trigger tile. Null uses the matching entry of `Spaces`, else the type icon. */
  @Input() public CurrentSpaceImageUrl: string | null = null;
  @Input() public HasHome = true;
  /** Kept for the host's binding; the design's switcher has no needs shortcut. */
  @Input() public NeedsCount = 0;
  @Input() public CanCreateSpace = false;
  /** The viewer is staff: only staff see the sealed mark on a row. */
  @Input() public IsStaff = false;

  @Input()
  public set IsOpen(value: boolean) {
    if (!this.viewReady) {
      this.openOnInit = value;
      return;
    }
    if (value && this.Mode === 'closed') this.openFromTrigger();
    else if (!value) this.ClosePopover();
  }
  public get IsOpen(): boolean {
    return this.Mode !== 'closed';
  }

  @Output() public SpaceSelected = new EventEmitter<string>();
  @Output() public HomeRequested = new EventEmitter<void>();
  /** Kept for the host's binding; the design's switcher has no needs shortcut, so this does not fire. */
  @Output() public NeedsRequested = new EventEmitter<void>();
  @Output() public NewSpaceRequested = new EventEmitter<void>();
  @Output() public OpenChanged = new EventEmitter<boolean>();

  public FilterQuery = '';
  /** How the list is showing: not at all, as the popover under the trigger, or as the phone modal. */
  public Mode: 'closed' | 'popover' | 'sheet' = 'closed';

  private viewReady = false;
  private openOnInit = false;
  private wasOpenAtPointerDown = false;

  public ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.openOnInit) {
      Promise.resolve().then(() => this.openFromTrigger());
    }
  }

  public get FilterPlaceholder(): string {
    return `Find a space (${this.Spaces.length})…`;
  }

  public get HasQuery(): boolean {
    return this.FilterQuery.trim().length > 0;
  }

  private get currentSpace(): CollabSpaceSwitcherItem | undefined {
    return this.CurrentSpaceId ? this.Spaces.find((s) => UUIDsEqual(s.id, this.CurrentSpaceId)) : undefined;
  }

  public get ResolvedCurrentSpaceName(): string {
    return this.currentSpace?.name || this.CurrentSpaceName || 'Spaces';
  }

  public get ResolvedCurrentSpaceType(): string {
    return this.CurrentSpaceTypeName || this.currentSpace?.spaceType || '';
  }

  public get ResolvedCurrentSpaceImageUrl(): string | null {
    return this.CurrentSpaceImageUrl || this.currentSpace?.imageUrl || null;
  }

  public get FilteredAllSpaces(): CollabSpaceSwitcherItem[] {
    const query = this.FilterQuery.trim().toLowerCase();
    if (!query) {
      return [...this.Spaces];
    }
    return this.Spaces.filter(
      (s) => s.name.toLowerCase().includes(query) || (s.spaceType ? s.spaceType.toLowerCase().includes(query) : false),
    );
  }

  public get FilteredStarredSpaces(): CollabSpaceSwitcherItem[] {
    return this.FilteredAllSpaces.filter((s) => Boolean(s.isStarred));
  }

  /** The "All spaces" rows: a flat list while searching, otherwise each listed space under its listed parent. */
  public get ListedRows(): SwitcherRow[] {
    const listed = this.FilteredAllSpaces;
    if (this.HasQuery) {
      return listed.map((item) => ({ item, depth: 0 }));
    }
    const isListed = (id: string): boolean => listed.some((s) => UUIDsEqual(s.id, id));
    const rows: SwitcherRow[] = [];
    const walk = (item: CollabSpaceSwitcherItem, depth: number): void => {
      rows.push({ item, depth });
      for (const kid of listed) {
        if (kid.parentId && UUIDsEqual(kid.parentId, item.id)) walk(kid, depth + 1);
      }
    };
    for (const root of listed) {
      if (!root.parentId || !isListed(root.parentId)) walk(root, 0);
    }
    return rows;
  }

  public TintOf(typeName: string | null | undefined): TileTint {
    return TileTintOf(typeName);
  }

  public IconOf(typeName: string | null | undefined): CollabIconName {
    return TileIconOf(typeName);
  }

  public RowPadding(depth: number): string {
    return `5px 8px 5px ${ROW_BASE_PAD_PX + depth * ROW_INDENT_PX}px`;
  }

  public StatusOf(space: CollabSpaceSwitcherItem): string {
    return space.status || 'Active';
  }

  public NeedsOf(space: CollabSpaceSwitcherItem): number {
    return space.needsCount ?? 0;
  }

  public NeedsLabel(space: CollabSpaceSwitcherItem): string {
    const n = this.NeedsOf(space);
    return `${n} ${n === 1 ? 'needs' : 'need'} you`;
  }

  public IsCurrentSpace(spaceId: string): boolean {
    return Boolean(this.CurrentSpaceId && UUIDsEqual(spaceId, this.CurrentSpaceId));
  }

  public HasActivityDot(space: CollabSpaceSwitcherItem): boolean {
    return Boolean(space.hasActivity || (space.unreadCount ?? 0) > 0);
  }

  /** Opens the list as the phone modal, without the trigger (the design's Home "Spaces" button). */
  public Open(): void {
    this.ClosePopover();
    this.FilterQuery = '';
    this.setMode('sheet');
  }

  /** The trigger: opens the list (popover, or the modal on a phone), or closes it when it is open. */
  public TogglePopover(event?: Event): void {
    event?.stopPropagation();
    const wasOpen = this.wasOpenAtPointerDown || this.Mode !== 'closed';
    this.wasOpenAtPointerDown = false;
    if (wasOpen) {
      this.ClosePopover();
      return;
    }
    this.openFromTrigger();
  }

  public ClosePopover(): void {
    if (this.Mode === 'popover') this.popRef.nativeElement.hidePopover();
    this.setMode('closed');
  }

  public OnSelectSpace(spaceId: string): void {
    this.SpaceSelected.emit(spaceId);
    this.ClosePopover();
  }

  public OnFilterQueryChange(query: string): void {
    this.FilterQuery = query;
    this.cdr.markForCheck();
  }

  public OnHome(): void {
    this.HomeRequested.emit();
    this.ClosePopover();
  }

  public OnNewSpace(): void {
    this.NewSpaceRequested.emit();
    this.ClosePopover();
  }

  // A click on the trigger while the popover is open first light-dismisses it; remember that so the click does not reopen it.
  public OnTriggerPointerDown(): void {
    this.wasOpenAtPointerDown = this.Mode === 'popover';
  }

  public OnPopoverToggle(event: Event): void {
    if ('newState' in event && event.newState === 'closed' && this.Mode === 'popover') {
      this.setMode('closed');
    }
  }

  public OnSheetClosed(): void {
    if (this.Mode === 'sheet') this.setMode('closed');
  }

  private openFromTrigger(): void {
    this.FilterQuery = '';
    const surface = this.hostRef.nativeElement.closest('.mjc-ui');
    if (surface && surface.clientWidth < NARROW_SURFACE_PX) {
      this.setMode('sheet');
      return;
    }
    this.setMode('popover');
    this.cdr.detectChanges();
    const pop = this.popRef.nativeElement;
    pop.showPopover();
    this.placePopover(pop, this.triggerRef.nativeElement);
  }

  /** The design's placement: under the trigger, left-aligned with it, kept inside the viewport. */
  private placePopover(pop: HTMLElement, anchor: HTMLElement): void {
    pop.style.width = `${Math.min(POPOVER_WIDTH_PX, window.innerWidth - 2 * VIEWPORT_MARGIN_PX)}px`;
    const box = anchor.getBoundingClientRect();
    const top = Math.min(box.bottom + ANCHOR_GAP_PX, window.innerHeight - pop.offsetHeight - VIEWPORT_MARGIN_PX);
    const left = Math.max(VIEWPORT_MARGIN_PX, Math.min(box.left, window.innerWidth - pop.offsetWidth - VIEWPORT_MARGIN_PX));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
  }

  private setMode(next: 'closed' | 'popover' | 'sheet'): void {
    if (next === this.Mode) return;
    const wasOpen = this.Mode !== 'closed';
    this.Mode = next;
    if (wasOpen !== (next !== 'closed')) this.OpenChanged.emit(next !== 'closed');
    this.cdr.markForCheck();
  }
}

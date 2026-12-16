import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { CollabIconComponent } from './icon.component';

/** How a Collaboration dialog presents on a wide screen. On a narrow one every dialog is a bottom sheet. */
export type CollabDialogMode = 'drawer' | 'modal';

/** Below this width of the `.mjc-ui` surface a dialog opens as a bottom sheet (the design's phone breakpoint). */
const NARROW_SURFACE_PX = 720;

let nextTitleId = 0;

/**
 * The one dialog shell of the Collaboration design, on the native `<dialog>` element: a right slide-over drawer for
 * looking at one thing (a file, a task, a meeting), a centred modal for a decision, and a bottom sheet on a phone.
 * Render it while the dialog should be open; it opens itself, and emits `Closed` when the person dismisses it
 * (close button, Escape, a click outside). Content goes in the body; footer buttons project with `ngProjectAs="[dlgFoot]"`
 * and a leading title mark (a file badge, an icon) with `ngProjectAs="[dlgMark]"`. A footer `type="submit"` button
 * emits `Submitted`.
 */
@Component({
    selector: 'mjc-dlg',
    standalone: true,
    imports: [CollabIconComponent],
    template: `
        <dialog #dlg [class]="presentation" [class.wide]="Wide && presentation === 'modal'" [attr.closedby]="Locked ? 'none' : 'any'" [attr.aria-labelledby]="titleId" (cancel)="onNativeCancel($event)" (close)="onNativeClose()" (pointerdown)="onPointerDown($event)" (pointerup)="onPointerUp($event)">
            <div class="dlg-head">
                <h1 [id]="titleId"><ng-content select="[dlgMark]" /><span class="ellipsis">{{ Title }}</span></h1>
                <button type="button" class="icon-btn" aria-label="Close" [disabled]="Locked" (click)="Close()"><mjc-icon Name="x" /></button>
            </div>
            <form (submit)="onSubmit($event)">
                <div class="dlg-body"><ng-content /></div>
                <div class="dlg-foot"><ng-content select="[dlgFoot]" /></div>
            </form>
        </dialog>
    `,
    styles: [':host { display: contents; }'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabDialogComponent implements AfterViewInit, OnDestroy {
    @Input() public Mode: CollabDialogMode = 'drawer';
    @Input() public Wide = false;
    @Input() public Title = '';
    /** While true the dialog cannot be dismissed (a save is running). */
    @Input() public Locked = false;

    /** The dialog was dismissed. The owner stops rendering it. */
    @Output() public Closed = new EventEmitter<void>();
    /** The dialog's form was submitted (its primary button). The dialog stays open until the owner stops rendering it. */
    @Output() public Submitted = new EventEmitter<void>();

    @ViewChild('dlg', { static: true }) private dialogRef!: ElementRef<HTMLDialogElement>;

    public readonly titleId = `mjc-dlg-title-${++nextTitleId}`;
    public presentation: CollabDialogMode | 'sheet' = 'drawer';
    private pressedOutside = false;
    private resizeObserver: ResizeObserver | null = null;
    private readonly onWindowResize = (): void => this.syncSurfaceBounds();
    private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

    public ngAfterViewInit(): void {
        const surface = this.host.nativeElement.closest<HTMLElement>('.mjc-ui');
        this.presentation = surface && surface.clientWidth < NARROW_SURFACE_PX ? 'sheet' : this.Mode;
        const dialog = this.dialogRef.nativeElement;
        dialog.className = this.presentation + (this.Wide && this.presentation === 'modal' ? ' wide' : '');
        this.syncSurfaceBounds();
        if (typeof ResizeObserver !== 'undefined' && surface) {
            this.resizeObserver = new ResizeObserver(() => this.syncSurfaceBounds());
            this.resizeObserver.observe(surface);
        }
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', this.onWindowResize);
        }
        if (!dialog.open) dialog.showModal();
    }

    public ngOnDestroy(): void {
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        if (typeof window !== 'undefined') {
            window.removeEventListener('resize', this.onWindowResize);
        }
        const dialog = this.dialogRef.nativeElement;
        if (dialog.open) dialog.close();
    }

    /** Pins drawers and mobile sheets inside `.mjc-ui` bounds instead of escaping over MJ Explorer chrome. */
    private syncSurfaceBounds(): void {
        const surface = this.host.nativeElement.closest<HTMLElement>('.mjc-ui');
        if (!surface || typeof window === 'undefined') return;
        const box = surface.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0) return;
        const dialog = this.dialogRef.nativeElement;
        const right = Math.max(0, window.innerWidth - box.right);
        const bottom = Math.max(0, window.innerHeight - box.bottom);
        dialog.style.setProperty('--d-top', `${Math.max(0, box.top)}px`);
        dialog.style.setProperty('--d-right', `${right}px`);
        dialog.style.setProperty('--d-bottom', `${bottom}px`);
        dialog.style.setProperty('--d-maxw', `${Math.max(280, box.width)}px`);
        dialog.style.setProperty('--s-left', `${Math.max(0, box.left)}px`);
        dialog.style.setProperty('--s-top', `${Math.max(0, box.top)}px`);
        dialog.style.setProperty('--s-right', `${right}px`);
        dialog.style.setProperty('--s-bottom', `${bottom}px`);
        dialog.style.setProperty('--s-width', `${box.width}px`);
        dialog.style.setProperty('--s-max', `${Math.max(240, Math.round(box.height * 0.9))}px`);
    }

    /** Closes the dialog and tells the owner. */
    public Close(): void {
        if (this.Locked) return;
        const dialog = this.dialogRef.nativeElement;
        if (dialog.open) dialog.close();
        else this.Closed.emit();
    }

    public onNativeCancel(event: Event): void {
        if (this.Locked) event.preventDefault();
    }

    public onNativeClose(): void {
        this.Closed.emit();
    }

    public onSubmit(event: Event): void {
        event.preventDefault();
        this.Submitted.emit();
    }

    // A click that starts and ends on the backdrop closes the dialog where the browser has no `closedby` (Safari).
    public onPointerDown(event: PointerEvent): void {
        this.pressedOutside = this.isOutside(event);
    }

    public onPointerUp(event: PointerEvent): void {
        if (this.Locked || 'closedBy' in HTMLDialogElement.prototype) return;
        if (this.pressedOutside && this.isOutside(event)) this.Close();
    }

    private isOutside(event: PointerEvent): boolean {
        const box = this.dialogRef.nativeElement.getBoundingClientRect();
        return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    }
}

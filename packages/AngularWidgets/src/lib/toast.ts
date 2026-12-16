import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { CollabIconComponent } from './icon.component';

/** One message on screen: what happened, and how to take it back when that is possible. */
export interface CollabToast {
    Message: string;
    Undo?: () => void;
}

/** How long a plain message stays up. */
const TOAST_MS = 2800;
/** An undoable message stays up longer, so there is time to read it and react. */
const UNDOABLE_TOAST_MS = 8000;

/** Shows the Collaboration design's confirmation pill: one message at a time, with Undo when the action can be reversed. */
@Injectable({ providedIn: 'root' })
export class CollabToastService {
    public readonly Current = signal<CollabToast | null>(null);
    private timer: ReturnType<typeof setTimeout> | null = null;

    public Show(message: string, undo?: () => void): void {
        this.clearTimer();
        this.Current.set({ Message: message, Undo: undo });
        this.timer = setTimeout(() => this.Dismiss(), undo ? UNDOABLE_TOAST_MS : TOAST_MS);
    }

    public Dismiss(): void {
        this.clearTimer();
        this.Current.set(null);
    }

    private clearTimer(): void {
        if (this.timer != null) clearTimeout(this.timer);
        this.timer = null;
    }
}

/** Renders the current toast. A surface mounts it once inside `.mjc-ui`. */
@Component({
    selector: 'mjc-toast',
    standalone: true,
    imports: [CollabIconComponent],
    template: `
        @if (toasts.Current(); as toast) {
            <div class="toast" role="status" aria-live="polite">
                <mjc-icon Name="check" /><span>{{ toast.Message }}</span>
                @if (toast.Undo; as undo) {
                    <button type="button" class="toast-undo" (click)="onUndo(undo)">Undo</button>
                }
            </div>
        }
    `,
    styles: [':host { display: contents; }'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabToastComponent {
    public readonly toasts = inject(CollabToastService);

    public onUndo(undo: () => void): void {
        this.toasts.Dismiss();
        undo();
    }
}

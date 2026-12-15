import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { avatarColorClass } from '@mj-biz-apps/collaboration-core';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { AvatarItem } from './types';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

@Component({
  selector: 'mjc-avatar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="av {{ isAi ? 'ai-av' : computedColorClass }} {{ Size }} {{ isOutside ? 'ext' : '' }} {{ Stacked ? 'stacked' : '' }} {{ isAi && avatarUrl ? 'has-img' : '' }}"
      [attr.title]="name || null"
      [attr.aria-label]="name || initials">
      @if (avatarUrl) {
        <img [src]="avatarUrl" [alt]="name || initials" class="av-img" />
      } @else if (iconClass) {
        <i [class]="iconClass" aria-hidden="true"></i>
      } @else {
        {{ initials }}
      }
      @if (isOnline) {
        <span class="presence"></span>
      }
    </span>
  `,
  styles: [COLLAB_TOKENS_CSS, `
    :host {
      display: inline-flex;
      vertical-align: middle;
      color: var(--mj-text-primary);
      font-family: var(--mj-font-family, Inter, sans-serif);
      font-feature-settings: var(--mjc-font-feature-settings, 'cv11', 'ss01');
      line-height: var(--mjc-line-height, 1.45);
    }
    .av {
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 28px;
      height: 28px;
      border-radius: 99px;
      font-size: 11px;
      font-weight: 650;
      color: var(--mj-brand-on-primary);
      letter-spacing: .01em;
      background: var(--mj-text-muted);
      user-select: none;
      box-sizing: border-box;
    }
    .av.xs { width: 20px; height: 20px; font-size: 9px; }
    .av.sm { width: 24px; height: 24px; font-size: 10px; }
    .av.md { width: 32px; height: 32px; font-size: 12px; }
    .av.lg { width: 40px; height: 40px; font-size: 14px; }
    .av.xl { width: 56px; height: 56px; font-size: 19px; }

    /* Assistant rounded-square mark (storyboard rule) */
    .av.ai-av {
      border-radius: 8px;
      background: linear-gradient(135deg, var(--mjc-ai-from), var(--mjc-ai-to));
      color: var(--mj-brand-on-primary);
    }
    .av.ai-av.xs { border-radius: 5px; }
    .av.ai-av.sm { border-radius: 6px; }
    .av.ai-av.md { border-radius: 9px; }
    .av.ai-av.lg { border-radius: 11px; }
    .av.ai-av.xl { border-radius: 14px; }
    .av.ai-av.has-img {
      background: transparent;
      overflow: hidden;
    }

    /* Outside people carry a cyan ring everywhere */
    .av.ext {
      box-shadow: 0 0 0 2px var(--mj-bg-surface), 0 0 0 3.5px var(--mjc-shared-strong);
    }

    /* In a stack the avatars overlap: each wears a ring of the surface, and an outside person's cyan ring is drawn a little tighter */
    .av.stacked {
      box-shadow: 0 0 0 2px var(--mj-bg-surface);
    }
    .av.stacked.ext {
      box-shadow: 0 0 0 1.5px var(--mj-bg-surface), 0 0 0 3px var(--mjc-shared-strong);
    }

    /* 10-color avatar categorical palette */
    .av.c1 { background: #6366f1; } /* hex-ok: categorical palette */
    .av.c2 { background: #0ea5e9; } /* hex-ok: categorical palette */
    .av.c3 { background: #f97316; } /* hex-ok: categorical palette */
    .av.c4 { background: #14b8a6; } /* hex-ok: categorical palette */
    .av.c5 { background: #e11d48; } /* hex-ok: categorical palette */
    .av.c6 { background: #8b5cf6; } /* hex-ok: categorical palette */
    .av.c7 { background: #64748b; } /* hex-ok: categorical palette */
    .av.c8 { background: #059669; } /* hex-ok: categorical palette */
    .av.c9 { background: #d97706; } /* hex-ok: categorical palette */
    .av.c10 { background: #0f766e; } /* hex-ok: categorical palette */

    .av-img {
      width: 100%;
      height: 100%;
      border-radius: 99px;
      object-fit: cover;
    }
    .av.ai-av .av-img {
      border-radius: inherit;
    }

    .presence {
      position: absolute;
      right: -1px;
      bottom: -1px;
      width: 9px;
      height: 9px;
      border-radius: 9px;
      background: var(--mj-status-success);
      box-shadow: 0 0 0 2px var(--mj-bg-surface);
    }
  `]
})
export class CollabAvatarComponent {
  @Input() public Avatar?: AvatarItem;
  @Input() public Initials = '';
  @Input() public Name = '';
  @Input() public AvatarUrl = '';
  @Input() public IconClass = '';
  @Input() public ColorClass = '';
  @Input() public PersonId = '';
  @Input() public Size: AvatarSize = 'md';
  @Input() public IsAi = false;
  @Input() public IsOutside = false;
  @Input() public IsOnline = false;
  /** Drawn in an `mjc-avatar-stack`, overlapping its neighbours: the avatar wears a ring of the surface so each stays legible. */
  @Input() public Stacked = false;

  public get initials(): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.initials || this.Initials;
  }

  public get name(): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.name || this.Name;
  }

  public get avatarUrl(): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.avatarUrl || this.AvatarUrl;
  }

  public get iconClass(): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.iconClass || this.IconClass;
  }

  public get isAi(): boolean {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.isAi ?? this.IsAi;
  }

  public get isOutside(): boolean {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.isOutside ?? this.IsOutside;
  }

  public get isOnline(): boolean {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return this.Avatar?.isOnline ?? this.IsOnline;
  }

  public get computedColorClass(): string {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const cc = this.Avatar?.colorClass || this.ColorClass;
    if (cc) {
      return cc;
    }
    const pid = this.Avatar?.id || this.PersonId;
    if (pid) {
      return avatarColorClass(pid);
    }
    const n = this.name;
    if (n) {
      return avatarColorClass(n);
    }
    return 'c1';
  }
}


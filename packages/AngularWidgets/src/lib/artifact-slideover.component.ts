/**
 * SPDX-License-Identifier: BUSL-1.1
 *
 * Right-hand in-place slide-over sheet hosting MemberJunction's `<mj-artifact-viewer-panel>`
 * so users can inspect documents, presentations, PDFs, and other artifacts without leaving
 * the active Collaboration space or changing the host application route.
 */
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostListener,
  InjectionToken,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { CompositeKey, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { ArtifactsModule, type ArtifactVersionSavedEvent, type ArtifactViewerViewMode } from '@memberjunction/ng-artifacts';
import { COLLAB_TOKENS_CSS } from './tokens';

const ARTIFACTS_ENTITY_NAME = 'mj: artifacts';

/** View mode forwarded to MemberJunction's `<mj-artifact-viewer-panel>` (e.g. `'edit'` for MJ Docs Studio). */
export type SpaceArtifactViewMode = ArtifactViewerViewMode;

/** Narrowed version-saved payload emitted when MJ Docs / Artifact Viewer persists a new immutable version. */
export interface SpaceArtifactVersionSavedEvent {
  ArtifactID: string;
  VersionID?: string;
  VersionNumber: number;
  UpdatedAt: Date;
}

/** Request payload for opening an artifact in Collaboration's in-place slide-over sheet. */
export interface SpaceArtifactOpenRequest {
  artifactId: string;
  versionNumber?: number;
  canEdit?: boolean;
  canShare?: boolean;
  title?: string;
  viewMode?: SpaceArtifactViewMode;
  spaceItemId?: string;
  spaceBand?: 'Shared' | 'Team';
  isNewDraft?: boolean;
  startMaximized?: boolean;
}

/** Callback signature provided to contributed space tabs and overview cards to open an artifact in-place. */
export type SpaceArtifactOpenCallback = (request: string | SpaceArtifactOpenRequest) => void;

/**
 * Injection token provided by Collaboration's host surface so contributed `BaseSpaceTab` and
 * `BaseSpaceOverviewCard` components can open any `MJ: Artifacts` record in the shared in-place slide-over.
 */
export const COLLAB_OPEN_ARTIFACT = new InjectionToken<SpaceArtifactOpenCallback>('COLLAB_OPEN_ARTIFACT');

/** Normalizes either a bare artifact ID string or a full open request object, returning `null` when empty. */
export function normalizeArtifactOpenRequest(
  request: string | SpaceArtifactOpenRequest | null | undefined,
): SpaceArtifactOpenRequest | null {
  if (!request) return null;
  if (typeof request === 'string') {
    const trimmed = request.trim();
    return trimmed ? { artifactId: trimmed } : null;
  }
  const trimmed = (request.artifactId ?? '').trim();
  if (!trimmed) return null;
  return {
    ...request,
    artifactId: trimmed,
  };
}

/** Extracts the `ID` value from a `CompositeKey`, returning `null` when missing. */
function extractCompositeKeyId(compositeKey: CompositeKey | null | undefined): string | null {
  if (!compositeKey) return null;
  const direct = compositeKey.GetValueByFieldName('ID');
  if (direct != null && String(direct).trim()) {
    return String(direct).trim();
  }
  const fallback = compositeKey.KeyValuePairs?.[0]?.Value;
  return fallback != null && String(fallback).trim() ? String(fallback).trim() : null;
}

/**
 * Accessible right-hand slide-over sheet embedding `@memberjunction/ng-artifacts`'s
 * `<mj-artifact-viewer-panel>` in place over Collaboration.
 *
 * - Default width: `min(920px, 72vw)` (expands to `100vw` when maximized)
 * - Keyboard accessible: `role="dialog"`, `aria-modal="true"`, closes on `Escape` or backdrop click
 * - 100% `--mj-*` semantic design tokens for Light & Dark themes
 */
@Component({
  selector: 'mjc-artifact-slideover',
  standalone: true,
  imports: [ArtifactsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (IsOpen && activeArtifactId) {
      <div
        class="mjc-slideover-backdrop"
        data-testid="artifact-slideover-backdrop"
        (click)="onBackdropClick($event)">
        <section
          class="mjc-slideover-sheet"
          [class.is-maximized]="isMaximized"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="AriaLabel || Title || 'Artifact viewer'"
          data-testid="artifact-slideover-sheet"
          (click)="$event.stopPropagation()">
          @if (SpaceBand) {
            <div class="mjc-slideover-space-bar" data-testid="artifact-slideover-space-bar">
              <div class="mjc-slideover-space-bar-left">
                @if (SpaceBand === 'Team') {
                  <span class="mjc-slideover-band-pill is-team" data-testid="slideover-band-pill">
                    <i class="fa-solid fa-lock" aria-hidden="true"></i>
                    <span>{{ TeamOrgName ? TeamOrgName + ' team only' : 'Team only' }}</span>
                  </span>
                } @else {
                  <span class="mjc-slideover-band-pill is-shared" data-testid="slideover-band-pill">
                    <i class="fa-solid fa-eye" aria-hidden="true"></i>
                    <span>{{ ClientOrgName ? 'Shared with ' + ClientOrgName : 'Shared' }}</span>
                  </span>
                }
                @if (IsClientPreview) {
                  <span class="mjc-slideover-preview-pill" data-testid="slideover-client-preview-pill">
                    Client view · Read-only
                  </span>
                }
              </div>
              <div class="mjc-slideover-space-bar-right">
                @if (!IsClientPreview && CanShareToSpace && SpaceBand === 'Team') {
                  <button
                    type="button"
                    class="mjc-slideover-bar-btn is-primary"
                    data-testid="slideover-share-to-space-btn"
                    (click)="ShareToSpaceRequested.emit()">
                    <i class="fa-solid fa-share-nodes" aria-hidden="true"></i>
                    <span>Share with {{ ClientOrgName || 'client' }}…</span>
                  </button>
                }
                @if (!IsClientPreview && CanShareToSpace && SpaceBand === 'Shared') {
                  <button
                    type="button"
                    class="mjc-slideover-bar-btn"
                    data-testid="slideover-unshare-to-team-btn"
                    (click)="UnshareToTeamRequested.emit()">
                    <i class="fa-solid fa-lock" aria-hidden="true"></i>
                    <span>Move back to Team only</span>
                  </button>
                }
                @if (!IsClientPreview && IsNewDraft) {
                  <button
                    type="button"
                    class="mjc-slideover-bar-btn is-danger"
                    data-testid="slideover-discard-draft-btn"
                    (click)="DiscardDraftRequested.emit()">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                    <span>Discard draft</span>
                  </button>
                }
              </div>
            </div>
          }
          @if (CurrentUser) {
            <mj-artifact-viewer-panel
              class="mjc-slideover-viewer"
              [Provider]="Provider"
              [artifactId]="activeArtifactId"
              [CurrentUser]="CurrentUser"
              [EnvironmentId]="EnvironmentId"
              [VersionNumber]="activeVersionNumber"
              [ViewMode]="ViewMode"
              [ShowHeader]="true"
              [ShowTabs]="ShowTabs"
              [ShowCloseButton]="true"
              [ShowMaximizeButton]="ShowMaximizeButton"
              [ShowSaveToCollection]="ShowSaveToCollection"
              [CanEdit]="CanEdit"
              [canShare]="CanShare"
              [IsMaximized]="isMaximized"
              (Closed)="close()"
              (MaximizeToggled)="toggleMaximize()"
              (NavigateToLink)="onViewerNavigateToLink($event)"
              (OpenArtifactRequested)="onRelatedArtifactRequested($event)"
              (OpenEntityRecord)="onViewerOpenEntityRecord($event)"
              (VersionSaved)="VersionSaved.emit($event)">
            </mj-artifact-viewer-panel>
          } @else {
            <div class="mjc-slideover-fallback" data-testid="artifact-slideover-no-user">
              <div class="mjc-slideover-fallback-head">
                <span class="mjc-slideover-fallback-title">{{ Title || 'Artifact' }}</span>
                <button
                  type="button"
                  class="mjc-slideover-fallback-close"
                  aria-label="Close artifact viewer"
                  (click)="close()">
                  <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </div>
              <div class="mjc-slideover-fallback-body">
                Sign in is required to load this artifact.
              </div>
            </div>
          }
        </section>
      </div>
    }
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: contents;
      }

      .mjc-slideover-backdrop {
        position: fixed;
        inset: 0;
        z-index: var(--mj-z-drawer, 1000);
        background: var(--mj-bg-overlay, color-mix(in srgb, var(--mj-text-primary) 50%, transparent));
        display: flex;
        justify-content: flex-end;
        align-items: stretch;
        animation: mjc-slideover-fade-in 0.16s ease-out;
      }

      .mjc-slideover-sheet {
        position: relative;
        z-index: calc(var(--mj-z-drawer, 1000) + 1);
        width: min(1160px, 86vw);
        max-width: 100vw;
        height: 100%;
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        background: var(--mj-surface-overlay-bg, var(--mj-bg-surface));
        color: var(--mj-text-primary);
        border-left: 1px solid var(--mj-surface-overlay-border, var(--mj-border-default));
        box-shadow: var(--mj-surface-overlay-shadow, var(--mj-shadow-2xl));
        font-family: var(--mj-font-family, Inter, sans-serif);
        transition: width 0.18s ease;
        animation: mjc-slideover-enter 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .mjc-slideover-space-bar {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-3, 12px);
        padding: var(--mj-space-2, 8px) var(--mj-space-4, 16px);
        background: var(--mj-bg-surface-card);
        border-bottom: 1px solid var(--mj-border-default);
        font-size: var(--mj-text-xs, 12px);
      }

      .mjc-slideover-space-bar-left,
      .mjc-slideover-space-bar-right {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2, 8px);
        flex-wrap: wrap;
        min-width: 0;
      }

      .mjc-slideover-band-pill {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5, 6px);
        padding: 3px var(--mj-space-2-5, 10px);
        border-radius: var(--mj-radius-full, 9999px);
        font-weight: 600;
        border: 1px solid var(--mj-border-default);
      }

      .mjc-slideover-band-pill.is-team {
        background: var(--mjc-team-bg);
        color: var(--mjc-team);
        border-color: var(--mjc-team-border);
      }

      .mjc-slideover-band-pill.is-shared {
        background: var(--mjc-shared-bg);
        color: var(--mjc-shared);
        border-color: var(--mjc-shared-border);
      }

      .mjc-slideover-preview-pill {
        display: inline-flex;
        align-items: center;
        padding: 3px var(--mj-space-2-5, 10px);
        border-radius: var(--mj-radius-full, 9999px);
        background: var(--mjc-warn-bg);
        color: var(--mjc-warn-text);
        font-weight: 600;
      }

      .mjc-slideover-bar-btn {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5, 6px);
        padding: 5px var(--mj-space-2-5, 10px);
        border-radius: var(--mj-radius-md, 6px);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
        font-size: var(--mj-text-xs, 12px);
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
      }

      .mjc-slideover-bar-btn:hover {
        background: var(--mj-bg-surface-hover);
      }

      .mjc-slideover-bar-btn.is-primary {
        background: var(--mjc-shared-strong);
        color: var(--mjc-on-shared-strong);
        border-color: var(--mjc-shared-strong);
      }

      .mjc-slideover-bar-btn.is-primary:hover {
        background: var(--mjc-shared-strong-hover);
        border-color: var(--mjc-shared-strong-hover);
      }

      .mjc-slideover-bar-btn.is-danger {
        background: var(--mjc-danger-bg);
        color: var(--mjc-danger);
        border-color: var(--mjc-danger-border);
      }

      .mjc-slideover-sheet.is-maximized {
        width: min(100vw, 100%);
        border-left: none;
      }

      .mjc-slideover-viewer {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        height: 100%;
        width: 100%;
      }

      .mjc-slideover-fallback {
        display: flex;
        flex-direction: column;
        height: 100%;
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
      }

      .mjc-slideover-fallback-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-card);
      }

      .mjc-slideover-fallback-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--mj-text-primary);
      }

      .mjc-slideover-fallback-close {
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-secondary);
        width: 30px;
        height: 30px;
        border-radius: 6px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .mjc-slideover-fallback-close:hover {
        background: var(--mj-bg-surface-hover);
        color: var(--mj-text-primary);
      }

      .mjc-slideover-fallback-body {
        padding: 24px 18px;
        font-size: 13.5px;
        color: var(--mj-text-secondary);
      }

      @media (max-width: 768px) {
        .mjc-slideover-sheet {
          width: 100vw;
          border-left: none;
        }
      }

      @keyframes mjc-slideover-fade-in {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      @keyframes mjc-slideover-enter {
        from {
          transform: translateX(24px);
          opacity: 0.96;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
    `,
  ],
})
export class CollabArtifactSlideoverComponent implements OnChanges {
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() public IsOpen = false;
  @Input() public Provider: IMetadataProvider | null = null;
  @Input() public ArtifactId: string | null = null;
  @Input() public VersionNumber?: number;
  @Input() public ViewMode?: SpaceArtifactViewMode;
  @Input() public StartMaximized = false;
  @Input() public CurrentUser: UserInfo | null = null;
  @Input() public EnvironmentId = '';
  @Input() public Title = '';
  @Input() public AriaLabel = '';
  @Input() public CanEdit = false;
  @Input() public CanShare = false;
  @Input() public ShowTabs = true;
  @Input() public ShowMaximizeButton = true;
  @Input() public ShowSaveToCollection = false;
  @Input() public SpaceBand: 'Shared' | 'Team' | null = null;
  @Input() public ClientOrgName = '';
  @Input() public TeamOrgName = '';
  @Input() public IsClientPreview = false;
  @Input() public CanShareToSpace = false;
  @Input() public IsNewDraft = false;

  @Output() public Closed = new EventEmitter<void>();
  @Output() public ArtifactSelected = new EventEmitter<string>();
  @Output() public OpenEntityRecordRequested = new EventEmitter<{ entityName: string; compositeKey: CompositeKey }>();
  @Output() public VersionSaved = new EventEmitter<ArtifactVersionSavedEvent>();
  @Output() public ShareToSpaceRequested = new EventEmitter<void>();
  @Output() public UnshareToTeamRequested = new EventEmitter<void>();
  @Output() public DiscardDraftRequested = new EventEmitter<void>();

  public isMaximized = false;
  public activeArtifactId: string | null = null;
  public activeVersionNumber: number | undefined = undefined;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['ArtifactId']) {
      const nextId = (this.ArtifactId ?? '').trim();
      this.activeArtifactId = nextId || null;
      this.activeVersionNumber = this.VersionNumber;
    } else if (changes['VersionNumber']) {
      this.activeVersionNumber = this.VersionNumber;
    }
    if (changes['IsOpen']) {
      this.isMaximized = this.IsOpen ? this.StartMaximized : false;
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  public onEscapeKey(event: Event): void {
    if (!this.IsOpen) return;
    event.stopPropagation();
    this.close();
  }

  public onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  public close(): void {
    this.isMaximized = false;
    this.Closed.emit();
    this.cdr.markForCheck();
  }

  public toggleMaximize(): void {
    this.isMaximized = !this.isMaximized;
    this.cdr.markForCheck();
  }

  public onViewerNavigateToLink(event: {
    type: 'conversation' | 'collection';
    id: string;
    artifactId?: string;
    versionNumber?: number;
    versionId?: string;
  }): void {
    const cleanId = (event?.artifactId ?? '').trim();
    if (!cleanId) return;
    this.activeArtifactId = cleanId;
    this.activeVersionNumber = event.versionNumber;
    this.ArtifactSelected.emit(cleanId);
    this.cdr.markForCheck();
  }

  public onRelatedArtifactRequested(artifactId: string): void {
    const cleanId = (artifactId ?? '').trim();
    if (!cleanId) return;
    this.activeArtifactId = cleanId;
    this.activeVersionNumber = undefined;
    this.ArtifactSelected.emit(cleanId);
    this.cdr.markForCheck();
  }

  public onViewerOpenEntityRecord(event: { entityName: string; compositeKey: CompositeKey }): void {
    if (!event?.entityName) return;
    if (event.entityName.trim().toLowerCase() === ARTIFACTS_ENTITY_NAME) {
      const artifactId = extractCompositeKeyId(event.compositeKey);
      if (artifactId) {
        this.onRelatedArtifactRequested(artifactId);
        return;
      }
    }
    this.OpenEntityRecordRequested.emit(event);
  }
}

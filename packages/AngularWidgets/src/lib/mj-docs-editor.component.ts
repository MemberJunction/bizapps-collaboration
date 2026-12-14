import {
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
import { FormsModule } from '@angular/forms';
import { MJButtonDirective, MJDropdownComponent } from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

/** One immutable version snapshot of an MJ Docs artifact. */
export interface CollabMjDocVersion {
  versionNumber: number;
  authorName: string;
  timestamp: string;
  changeNote: string;
  content: string;
  isLatest?: boolean;
}

/** Full in-app MJ Docs artifact document model. */
export interface CollabMjDocModel {
  id: string;
  artifactId?: string;
  activeVersionId?: string;
  title: string;
  folder: string;
  band: 'Shared' | 'Team';
  clientOrgName?: string;
  content: string;
  lastSavedBy: string;
  lastSavedWhen: string;
  activeAiVersionNumber: number;
  versions: readonly CollabMjDocVersion[];
}

/** Emitted when the author saves a new document version. */
export interface CollabMjDocSaveEvent {
  docId: string;
  title: string;
  content: string;
  changeNote: string;
}

/** Formatting command supported by the MJ Docs toolbar. */
export type CollabMjDocFormatCommand = 'h2' | 'bold' | 'italic' | 'list' | 'quote';

/** Inline formatting run inside a read-only MJ Docs block. */
export interface CollabMjDocInlineSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
}

interface VersionOption {
  value: number;
  label: string;
}

interface ReadOnlyBlock {
  kind: 'h1' | 'h2' | 'h3' | 'quote' | 'list' | 'paragraph';
  segments: CollabMjDocInlineSegment[];
  itemSegments?: CollabMjDocInlineSegment[][];
}

function findClosingStarRun(text: string, fromIndex: number, targetCount: number): number {
  let j = fromIndex;
  while (j < text.length) {
    if (text[j] === '*') {
      let runLen = 0;
      while (j + runLen < text.length && text[j + runLen] === '*') {
        runLen += 1;
      }
      if (runLen === targetCount && j > fromIndex) {
        return j;
      }
      j += runLen;
      continue;
    }
    j += 1;
  }
  return -1;
}

/** Parses `**bold**`, `*italic*`, and inline `` `code` `` safely in linear time without innerHTML. */
export function parseMjDocInlineSegments(text: string): CollabMjDocInlineSegment[] {
  if (!text) {
    return [];
  }
  const segments: CollabMjDocInlineSegment[] = [];
  let plain = '';
  let i = 0;

  const flushPlain = (): void => {
    if (plain.length > 0) {
      segments.push({ text: plain });
      plain = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    if (ch === '`') {
      const close = text.indexOf('`', i + 1);
      if (close > i + 1) {
        flushPlain();
        segments.push({ text: text.slice(i + 1, close), code: true });
        i = close + 1;
        continue;
      }
    }

    if (ch === '*') {
      let starCount = 0;
      while (i + starCount < text.length && text[i + starCount] === '*') {
        starCount += 1;
      }
      if (starCount >= 1 && starCount <= 3) {
        const close = findClosingStarRun(text, i + starCount, starCount);
        if (close > i + starCount) {
          flushPlain();
          const inner = text.slice(i + starCount, close);
          if (starCount === 3) {
            segments.push({ text: inner, bold: true, italic: true });
          } else if (starCount === 2) {
            segments.push({ text: inner, bold: true });
          } else {
            segments.push({ text: inner, italic: true });
          }
          i = close + starCount;
          continue;
        }
      }
      plain += text.slice(i, i + starCount);
      i += starCount;
      continue;
    }

    plain += ch;
    i += 1;
  }

  flushPlain();
  return segments;
}

@Component({
  selector: 'mjc-mj-docs-editor',
  standalone: true,
  imports: [NgTemplateOutlet, FormsModule, MJButtonDirective, MJDropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (Document) {
      <div class="docs-shell" data-testid="mj-docs-editor">
        <!-- Top Bar -->
        <header class="docs-topbar">
          <div class="topbar-left">
            <button
              type="button"
              mjButton
              Variant="flat"
              Size="sm"
              data-testid="docs-back-btn"
              (click)="CloseRequested.emit()"
            >
              <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>
              <span>Files</span>
            </button>

            <span class="brand-chip" data-testid="docs-brand-chip">
              <i class="fa-solid fa-file-lines" aria-hidden="true"></i>
              <span>MJ Docs</span>
            </span>

            <span
              class="vis-chip"
              [class.team]="Document.band === 'Team'"
              [class.shared]="Document.band === 'Shared'"
              data-testid="docs-visibility-chip"
            >
              <i [class]="Document.band === 'Team' ? 'fa-solid fa-lock' : 'fa-solid fa-users'" aria-hidden="true"></i>
              <span>{{ VisibilityLabel }}</span>
            </span>

            @if (Document.folder) {
              <span class="folder-label" data-testid="docs-folder-label">
                <i class="fa-regular fa-folder" aria-hidden="true"></i>
                <span>{{ Document.folder }}</span>
              </span>
            }
          </div>

          <div class="topbar-right">
            <div class="ai-version-picker">
              <span class="picker-label" id="mjc-ai-ver-label">AI active version</span>
              <div class="picker-dropdown">
                <mj-dropdown
                  AriaLabelledBy="mjc-ai-ver-label"
                  data-testid="docs-ai-version-dropdown"
                  [Data]="VersionOptions"
                  TextField="label"
                  ValueField="value"
                  [ValuePrimitive]="true"
                  [Disabled]="!IsEditable"
                  [ngModel]="Document.activeAiVersionNumber"
                  (ngModelChange)="OnActiveAiVersionSelected($event)"
                />
              </div>
            </div>

            @if (ShowStaffShareButton) {
              @if (Document.band === 'Team') {
                <button
                  type="button"
                  mjButton
                  Variant="outline"
                  Size="sm"
                  data-testid="docs-share-btn"
                  (click)="ShareRequested.emit()"
                >
                  <i class="fa-solid fa-share-nodes" aria-hidden="true"></i>
                  <span>Share…</span>
                </button>
              } @else {
                <button
                  type="button"
                  mjButton
                  Variant="outline"
                  Size="sm"
                  data-testid="docs-unshare-btn"
                  (click)="UnshareRequested.emit()"
                >
                  <i class="fa-solid fa-lock" aria-hidden="true"></i>
                  <span>Unshare…</span>
                </button>
              }
            }

            <button
              type="button"
              mjButton
              Variant="primary"
              Size="sm"
              data-testid="docs-save-btn"
              [Disabled]="!IsEditable || IsSaving"
              (click)="OnSaveNewVersion()"
            >
              <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
              <span>{{ IsSaving ? 'Saving…' : 'Save new version' }}</span>
            </button>
          </div>
        </header>

        <!-- Formatting Toolbar (only when editable) -->
        @if (IsEditable) {
          <div class="format-bar" role="toolbar" aria-label="Document formatting" data-testid="docs-format-toolbar">
            <div class="format-actions">
              <button
                type="button"
                class="fmt-btn"
                data-testid="fmt-h2"
                aria-label="Heading 2"
                (click)="ApplyFormat('h2')"
              >
                H2
              </button>
              <button
                type="button"
                class="fmt-btn strong"
                data-testid="fmt-bold"
                aria-label="Bold"
                (click)="ApplyFormat('bold')"
              >
                B
              </button>
              <button
                type="button"
                class="fmt-btn italic"
                data-testid="fmt-italic"
                aria-label="Italic"
                (click)="ApplyFormat('italic')"
              >
                I
              </button>
              <button
                type="button"
                class="fmt-btn"
                data-testid="fmt-list"
                aria-label="Bulleted list"
                (click)="ApplyFormat('list')"
              >
                • List
              </button>
              <button
                type="button"
                class="fmt-btn"
                data-testid="fmt-quote"
                aria-label="Quote"
                (click)="ApplyFormat('quote')"
              >
                “ Quote
              </button>
            </div>
            <span class="artifact-caption">Native MJ Artifact · edits stay inside Collaboration</span>
          </div>
        }

        <!-- Body Split: Canvas + Right Version History Rail -->
        <div class="docs-workspace">
          <main class="canvas-pane">
            <div class="canvas-sheet">
              @if (IsEditable) {
                <input
                  type="text"
                  class="doc-title-input"
                  aria-label="Document title"
                  data-testid="docs-title-input"
                  [(ngModel)]="DraftTitle"
                  placeholder="Untitled document"
                />
              } @else {
                <h1 class="doc-title-readonly" data-testid="docs-title-readonly">{{ DraftTitle }}</h1>
              }

              <div class="doc-meta-line" data-testid="docs-meta-line">
                Last saved by {{ Document.lastSavedBy }} · {{ Document.lastSavedWhen }} · Active version for Space Assistant: v{{ Document.activeAiVersionNumber }}
              </div>

              @if (IsEditable) {
                <div class="change-note-row">
                  <label class="sr-only" for="mjc-doc-change-note">Version change note</label>
                  <input
                    id="mjc-doc-change-note"
                    type="text"
                    class="mj-input change-note-input"
                    data-testid="docs-change-note-input"
                    [(ngModel)]="DraftChangeNote"
                    placeholder="Optional note for this version (e.g. Updated audit scope section)…"
                  />
                </div>
                <label class="sr-only" for="mjc-doc-body-editor">Document body</label>
                <textarea
                  #bodyTextarea
                  id="mjc-doc-body-editor"
                  class="doc-body-textarea"
                  data-testid="docs-body-editor"
                  [(ngModel)]="DraftContent"
                  rows="16"
                  placeholder="Start writing your MJ Doc…"
                ></textarea>
              } @else {
                <ng-template #inlineRuns let-segments="segments">
                  @for (seg of segments; track $index) {
                    @if (seg.code) {
                      <code class="ro-code">{{ seg.text }}</code>
                    } @else if (seg.bold && seg.italic) {
                      <strong><em>{{ seg.text }}</em></strong>
                    } @else if (seg.bold) {
                      <strong>{{ seg.text }}</strong>
                    } @else if (seg.italic) {
                      <em>{{ seg.text }}</em>
                    } @else {
                      {{ seg.text }}
                    }
                  }
                </ng-template>
                <article class="doc-readonly-body" data-testid="docs-body-readonly">
                  @for (block of ReadOnlyBlocks; track $index) {
                    @switch (block.kind) {
                      @case ('h1') {
                        <h1 class="ro-h1">
                          <ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" />
                        </h1>
                      }
                      @case ('h2') {
                        <h2 class="ro-h2">
                          <ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" />
                        </h2>
                      }
                      @case ('h3') {
                        <h3 class="ro-h3">
                          <ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" />
                        </h3>
                      }
                      @case ('quote') {
                        <blockquote class="ro-quote">
                          <ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" />
                        </blockquote>
                      }
                      @case ('list') {
                        <ul class="ro-list">
                          @for (itemSegs of block.itemSegments || []; track $index) {
                            <li>
                              <ng-container *ngTemplateOutlet="inlineRuns; context: { segments: itemSegs }" />
                            </li>
                          }
                        </ul>
                      }
                      @default {
                        <p class="ro-p">
                          <ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" />
                        </p>
                      }
                    }
                  }
                </article>
              }
            </div>
          </main>

          <aside class="version-rail" aria-label="Version history" data-testid="docs-version-rail">
            <div class="rail-header">
              <span class="rail-title">Version history</span>
              <span class="rail-count">{{ Document.versions.length }}</span>
            </div>

            <div class="version-list">
              @for (ver of SortedVersions; track ver.versionNumber) {
                <div
                  class="version-card"
                  [class.ai-active]="ver.versionNumber === Document.activeAiVersionNumber"
                  [attr.data-testid]="'version-card-' + ver.versionNumber"
                >
                  <div class="ver-top">
                    <span class="ver-num">
                      v{{ ver.versionNumber }}
                      @if (IsLatestVersion(ver)) {
                        <span class="ver-latest">· Latest</span>
                      }
                    </span>
                    <span class="ver-time">{{ ver.timestamp }}</span>
                  </div>

                  <div class="ver-author">{{ ver.authorName }}</div>
                  @if (ver.changeNote) {
                    <div class="ver-note">{{ ver.changeNote }}</div>
                  }

                  @if (ver.versionNumber === Document.activeAiVersionNumber) {
                    <div class="ai-scope-badge" [attr.data-testid]="'version-ai-active-' + ver.versionNumber">
                      <i class="fa-solid fa-sparkles" aria-hidden="true"></i>
                      <span>Active in AI scope</span>
                    </div>
                  }

                  <div class="ver-actions">
                    @if (ver.versionNumber !== Document.activeAiVersionNumber && IsEditable) {
                      <button
                        type="button"
                        mjButton
                        Variant="outline"
                        Size="sm"
                        [attr.data-testid]="'use-for-ai-' + ver.versionNumber"
                        (click)="OnActiveAiVersionSelected(ver.versionNumber)"
                      >
                        Use for AI
                      </button>
                    }
                    @if (!IsLatestVersion(ver) && IsEditable) {
                      <button
                        type="button"
                        mjButton
                        Variant="flat"
                        Size="sm"
                        [attr.data-testid]="'rollback-' + ver.versionNumber"
                        (click)="OnRollback(ver.versionNumber)"
                      >
                        Roll back
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </aside>
        </div>
      </div>
    }
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
        line-height: var(--mjc-line-height);
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }

      .docs-shell {
        display: flex;
        flex-direction: column;
        min-height: 100%;
        background: var(--mj-bg-page);
      }

      .docs-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 10px 18px;
        background: var(--mj-bg-surface);
        border-bottom: 1px solid var(--mj-border-default);
      }

      .topbar-left,
      .topbar-right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .brand-chip,
      .vis-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 24px;
        padding: 0 10px;
        border-radius: var(--mj-radius-full);
        font-size: 12px;
        font-weight: 700;
        border: 1px solid var(--mj-border-default);
        white-space: nowrap;
      }

      .brand-chip {
        background: color-mix(in srgb, var(--mj-brand-primary) 12%, transparent);
        border-color: color-mix(in srgb, var(--mj-brand-primary) 30%, transparent);
        color: var(--mj-brand-primary);
      }

      .vis-chip.team {
        background: var(--mjc-team-bg);
        border-color: var(--mjc-team-border);
        color: var(--mjc-team-strong);
      }

      .vis-chip.shared {
        background: var(--mjc-shared-bg);
        border-color: var(--mjc-shared-border);
        color: var(--mjc-shared-strong);
      }

      .folder-label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 12.5px;
        color: var(--mj-text-muted);
        font-weight: 500;
      }

      .ai-version-picker {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .picker-label {
        font-size: 12px;
        font-weight: 600;
        color: var(--mj-text-secondary);
        white-space: nowrap;
      }

      .picker-dropdown {
        min-width: 132px;
      }

      .format-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 8px 18px;
        background: var(--mj-bg-surface-card);
        border-bottom: 1px solid var(--mj-border-subtle);
      }

      .format-actions {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .fmt-btn {
        height: 28px;
        padding: 0 10px;
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 0.12s ease, border-color 0.12s ease;
      }

      .fmt-btn:hover {
        background: var(--mj-bg-surface-hover);
        border-color: var(--mj-border-strong);
      }

      .fmt-btn.strong {
        font-weight: 800;
      }

      .fmt-btn.italic {
        font-style: italic;
      }

      .artifact-caption {
        font-size: 12px;
        color: var(--mj-text-muted);
      }

      .docs-workspace {
        display: flex;
        flex: 1;
        min-height: 0;
      }

      .canvas-pane {
        flex: 1;
        min-width: 0;
        padding: 24px 28px 40px;
        overflow-y: auto;
      }

      .canvas-sheet {
        max-width: 820px;
        margin: 0 auto;
        padding: 28px 32px;
        background: var(--mj-bg-surface);
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-lg);
        box-shadow: var(--mj-shadow-sm);
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .doc-title-input {
        width: 100%;
        border: 0;
        border-bottom: 1px solid transparent;
        background: transparent;
        padding: 4px 0;
        font-family: inherit;
        font-size: 26px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--mj-text-primary);
        outline: none;
        box-sizing: border-box;
      }

      .doc-title-input:focus {
        border-bottom-color: var(--mj-border-focus);
      }

      .doc-title-readonly {
        margin: 0;
        font-size: 26px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--mj-text-primary);
      }

      .doc-meta-line {
        font-size: 12.5px;
        color: var(--mj-text-muted);
        padding-bottom: 10px;
        border-bottom: 1px solid var(--mj-border-subtle);
      }

      .change-note-row {
        display: flex;
      }

      .change-note-input {
        width: 100%;
        font-size: 12.5px;
      }

      .doc-body-textarea {
        width: 100%;
        min-height: 360px;
        padding: 14px 16px;
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-md);
        background: var(--mj-bg-surface-card);
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
        font-size: 14.5px;
        line-height: 1.65;
        resize: vertical;
        box-sizing: border-box;
      }

      .doc-body-textarea:focus {
        outline: none;
        border-color: var(--mj-border-focus);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--mj-brand-primary) 15%, transparent);
      }

      .doc-readonly-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
        font-size: 14.5px;
        line-height: 1.65;
        color: var(--mj-text-primary);
      }

      .ro-h1 {
        margin: 10px 0 4px;
        font-size: 22px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .ro-h2 {
        margin: 8px 0 2px;
        font-size: 18px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .ro-h3 {
        margin: 6px 0 2px;
        font-size: 15.5px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .ro-code {
        padding: 1px 5px;
        border-radius: var(--mj-radius-sm);
        background: var(--mj-bg-surface-sunken);
        border: 1px solid var(--mj-border-subtle);
        font-family: var(--mj-font-family-mono);
        font-size: 0.9em;
      }

      .ro-p {
        margin: 0;
      }

      .ro-quote {
        margin: 4px 0;
        padding: 12px 16px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mjc-surface-quote);
        color: var(--mj-text-secondary);
        font-style: italic;
      }

      .ro-list {
        margin: 0;
        padding-left: 20px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .version-rail {
        width: 290px;
        flex: none;
        border-left: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        padding: 16px 14px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        overflow-y: auto;
        box-sizing: border-box;
      }

      .rail-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .rail-title {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .rail-count {
        font-size: 11.5px;
        font-weight: 700;
        color: var(--mj-text-muted);
        background: var(--mj-bg-surface-sunken);
        padding: 2px 8px;
        border-radius: var(--mj-radius-full);
      }

      .version-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .version-card {
        padding: 11px 12px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-card);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .version-card.ai-active {
        border-color: var(--mjc-ok-border);
        background: var(--mjc-ok-bg);
      }

      .ver-top {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }

      .ver-num {
        font-size: 13px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .ver-latest {
        font-weight: 600;
        color: var(--mj-brand-primary);
      }

      .ver-time {
        font-size: 11px;
        color: var(--mj-text-muted);
      }

      .ver-author {
        font-size: 12px;
        font-weight: 600;
        color: var(--mj-text-secondary);
      }

      .ver-note {
        font-size: 12px;
        color: var(--mj-text-secondary);
      }

      .ai-scope-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        align-self: flex-start;
        padding: 2px 8px;
        border-radius: var(--mj-radius-full);
        background: var(--mj-bg-surface);
        border: 1px solid var(--mjc-ok-border);
        color: var(--mj-status-success-text);
        font-size: 11px;
        font-weight: 700;
      }

      .ver-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 2px;
      }

      @media (max-width: 960px) {
        .docs-workspace {
          flex-direction: column;
        }
        .canvas-pane {
          padding: 16px;
        }
        .canvas-sheet {
          padding: 20px;
        }
        .version-rail {
          width: 100%;
          border-left: 0;
          border-top: 1px solid var(--mj-border-default);
        }
      }
    `,
  ],
})
export class CollabMjDocsEditorComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private documentModel: CollabMjDocModel | null = null;

  @ViewChild('bodyTextarea') public BodyTextareaRef?: ElementRef<HTMLTextAreaElement>;

  public DraftTitle = '';
  public DraftContent = '';
  public DraftChangeNote = '';

  @Input()
  public set Document(value: CollabMjDocModel | null) {
    const prev = this.documentModel;
    this.documentModel = value;
    if (!value) {
      this.DraftTitle = '';
      this.DraftContent = '';
      this.DraftChangeNote = '';
    } else {
      const latestVersion = (doc: CollabMjDocModel): number =>
        doc.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0);
      const identityOrVersionChanged =
        !prev ||
        prev.id !== value.id ||
        prev.activeVersionId !== value.activeVersionId ||
        prev.versions.length !== value.versions.length ||
        latestVersion(prev) !== latestVersion(value);
      if (identityOrVersionChanged) {
        this.DraftTitle = value.title;
        this.DraftContent = value.content;
        this.DraftChangeNote = '';
      } else {
        if (value.title !== prev.title && this.DraftTitle === prev.title) {
          this.DraftTitle = value.title;
        }
        if (value.content !== prev.content && this.DraftContent === prev.content) {
          this.DraftContent = value.content;
        }
      }
    }
    this.cdr.markForCheck();
  }

  public get Document(): CollabMjDocModel | null {
    return this.documentModel;
  }

  @Input() public CanEdit = true;
  @Input() public IsClientPreview = false;
  @Input() public CanShare = true;
  @Input() public IsSaving = false;

  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public ActiveAiVersionChanged = new EventEmitter<number>();
  @Output() public ShareRequested = new EventEmitter<void>();
  @Output() public UnshareRequested = new EventEmitter<void>();
  @Output() public SaveNewVersion = new EventEmitter<CollabMjDocSaveEvent>();
  @Output() public RollbackRequested = new EventEmitter<number>();

  public get IsEditable(): boolean {
    return this.CanEdit && !this.IsClientPreview;
  }

  public get ShowStaffShareButton(): boolean {
    return this.CanShare && !this.IsClientPreview;
  }

  public get VisibilityLabel(): string {
    if (!this.documentModel) {
      return '';
    }
    if (this.documentModel.band === 'Team') {
      return 'Team only';
    }
    const org = this.documentModel.clientOrgName?.trim();
    return org ? `Shared with ${org}` : 'Shared with Client';
  }

  public get SortedVersions(): CollabMjDocVersion[] {
    if (!this.documentModel) {
      return [];
    }
    return [...this.documentModel.versions].sort((a, b) => b.versionNumber - a.versionNumber);
  }

  public get LatestVersionNumber(): number {
    const versions = this.SortedVersions;
    return versions.length > 0 ? versions[0].versionNumber : 0;
  }

  public get VersionOptions(): VersionOption[] {
    return this.SortedVersions.map((ver) => ({
      value: ver.versionNumber,
      label: this.IsLatestVersion(ver) ? `v${ver.versionNumber} · Latest` : `v${ver.versionNumber}`,
    }));
  }

  public get ReadOnlyBlocks(): ReadOnlyBlock[] {
    const lines = this.DraftContent.split('\n');
    const blocks: ReadOnlyBlock[] = [];
    let pendingList: CollabMjDocInlineSegment[][] = [];

    const flushList = (): void => {
      if (pendingList.length > 0) {
        blocks.push({ kind: 'list', segments: [], itemSegments: [...pendingList] });
        pendingList = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        continue;
      }
      if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
        pendingList.push(parseMjDocInlineSegments(line.slice(2).trim()));
        continue;
      }
      flushList();
      if (line.startsWith('### ')) {
        blocks.push({ kind: 'h3', segments: parseMjDocInlineSegments(line.slice(4).trim()) });
      } else if (line.startsWith('## ')) {
        blocks.push({ kind: 'h2', segments: parseMjDocInlineSegments(line.slice(3).trim()) });
      } else if (line.startsWith('# ')) {
        blocks.push({ kind: 'h1', segments: parseMjDocInlineSegments(line.slice(2).trim()) });
      } else if (line.startsWith('> ')) {
        blocks.push({ kind: 'quote', segments: parseMjDocInlineSegments(line.slice(2).trim()) });
      } else {
        blocks.push({ kind: 'paragraph', segments: parseMjDocInlineSegments(line) });
      }
    }
    flushList();
    return blocks;
  }

  public IsLatestVersion(version: CollabMjDocVersion): boolean {
    if (version.isLatest !== undefined) {
      return version.isLatest;
    }
    return version.versionNumber === this.LatestVersionNumber;
  }

  public ApplyFormat(command: CollabMjDocFormatCommand): void {
    if (!this.IsEditable) {
      return;
    }
    const textarea = this.BodyTextareaRef?.nativeElement;
    const start = textarea ? textarea.selectionStart : this.DraftContent.length;
    const end = textarea ? textarea.selectionEnd : this.DraftContent.length;
    const selected = this.DraftContent.slice(start, end);
    const before = this.DraftContent.slice(0, start);
    const after = this.DraftContent.slice(end);
    const prefixNewline = before.length > 0 && !before.endsWith('\n') ? '\n' : '';

    let insertion = '';
    let newStart = start;
    let newEnd = end;
    switch (command) {
      case 'h2': {
        const inner = selected || 'Section heading';
        const prefix = `${prefixNewline}## `;
        insertion = `${prefix}${inner}`;
        newStart = before.length + prefix.length;
        newEnd = newStart + inner.length;
        break;
      }
      case 'bold': {
        const inner = selected || 'bold text';
        insertion = `**${inner}**`;
        newStart = before.length + 2;
        newEnd = newStart + inner.length;
        break;
      }
      case 'italic': {
        const inner = selected || 'italic text';
        insertion = `*${inner}*`;
        newStart = before.length + 1;
        newEnd = newStart + inner.length;
        break;
      }
      case 'list': {
        const inner = selected || 'List item';
        const prefix = `${prefixNewline}- `;
        insertion = `${prefix}${inner}`;
        newStart = before.length + prefix.length;
        newEnd = newStart + inner.length;
        break;
      }
      case 'quote': {
        const inner = selected || 'Quoted excerpt';
        const prefix = `${prefixNewline}> `;
        insertion = `${prefix}${inner}`;
        newStart = before.length + prefix.length;
        newEnd = newStart + inner.length;
        break;
      }
    }

    this.DraftContent = `${before}${insertion}${after}`;
    this.cdr.detectChanges();
    if (textarea) {
      Promise.resolve().then(() => {
        if (textarea.value !== this.DraftContent) {
          textarea.value = this.DraftContent;
        }
        textarea.focus();
        textarea.setSelectionRange(newStart, newEnd);
      });
    }
  }

  public OnActiveAiVersionSelected(versionNumber: number): void {
    if (!this.IsEditable || typeof versionNumber !== 'number' || Number.isNaN(versionNumber)) {
      return;
    }
    this.ActiveAiVersionChanged.emit(versionNumber);
  }

  public OnSaveNewVersion(): void {
    if (!this.IsEditable || !this.documentModel || this.IsSaving) {
      return;
    }
    this.SaveNewVersion.emit({
      docId: this.documentModel.id,
      title: this.DraftTitle.trim() || this.documentModel.title,
      content: this.DraftContent,
      changeNote: this.DraftChangeNote.trim(),
    });
  }

  public OnRollback(versionNumber: number): void {
    if (!this.IsEditable) {
      return;
    }
    this.RollbackRequested.emit(versionNumber);
  }
}

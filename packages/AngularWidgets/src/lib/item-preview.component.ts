import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { MarkdownModule } from '@memberjunction/ng-markdown';
import type { AvatarItem, FileKind, RecentUseModel, SpaceBand } from './types';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { FileBadgeOf } from './ui-helpers';

/** One person who can see a file, as the drawer's names list shows them: "Ada Lovell (Partner)". */
export interface CollabFilePerson {
  Name: string;
  /** Their role; the part before " · " is shown. */
  Role?: string;
}

/** One version of a file, newest first in the drawer's history. */
export interface CollabFileVersion {
  Number: number;
  By: string;
  /** When it was added, as the host formats it ("Today", "Sep 24"). */
  When: string;
  Note?: string;
}

/**
 * The file drawer: who can see the file, its folder, when it was added, the person's own use of it, a preview, its versions,
 * and what the Assistant may do with it. The footer shares, unshares, discusses, deletes or closes. Every action is reported
 * through an output; the owner opens the matching dialog. Render it while the drawer is open.
 */
@Component({
  selector: 'mjc-item-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent, CollabIconComponent, MarkdownModule],
  template: `
    <mjc-dlg #dlg Mode="drawer" [Title]="Title" (Closed)="onClose()" data-testid="item-preview">
      <ng-container ngProjectAs="[dlgMark]"><span class="ftype {{ badge.Class }} sm">{{ badge.Label }}</span></ng-container>
      <dl class="facts">
        <dt>Who can see</dt>
        @if (!IsStaff) {
          <dd class="t-sm" data-testid="preview-who-everyone">Everyone in {{ SpaceName }} ({{ TeamPeople.length + ClientPeople.length }} people)</dd>
        } @else {
          <dd class="who-dd" data-testid="preview-who">
            @if (isTeamOnly) {
              <span class="chip team"><mjc-icon Name="lock" /> Team only</span>
            } @else {
              <span class="chip shared"><mjc-icon Name="eye" /> Shared with {{ ClientOrgName }}</span>
            }
            <details class="who-names">
              <summary><span>{{ whoCount }} people</span><mjc-icon Name="down" /></summary>
              @if (!isTeamOnly) {
                <p class="t-xs muted who-grp">{{ teamName }} ({{ TeamPeople.length }})</p>
              }
              <ul>
                @for (p of TeamPeople; track $index) {
                  <li class="t-sm" style="padding:var(--mj-space-0-5) 0">{{ p.Name }} @if (roleOf(p)) {<span class="muted">({{ roleOf(p) }})</span>}</li>
                }
              </ul>
              @if (!isTeamOnly) {
                <p class="t-xs muted who-grp">{{ ClientOrgName }} ({{ ClientPeople.length }})</p>
                <ul>
                  @for (p of ClientPeople; track $index) {
                    <li class="t-sm" style="padding:var(--mj-space-0-5) 0">{{ p.Name }} @if (roleOf(p)) {<span class="muted">({{ roleOf(p) }})</span>}</li>
                  }
                </ul>
              }
            </details>
          </dd>
        }
        @if (Folder) {
          <dt>Folder</dt>
          <dd class="row"><span class="chip">{{ Folder }}</span>@if (CanChange) {<button type="button" class="btn ghost sm" data-act="doc-move" (click)="MoveRequested.emit()" data-testid="preview-move">Move…</button>}</dd>
        }
        <dt>Added</dt>
        <dd class="t-sm">{{ Meta }}{{ Size ? ' · ' + Size : '' }}</dd>
        <dt>You</dt>
        <dd><span class="t-sm" data-testid="preview-you">{{ OpenedLabel ? 'Opened ' + OpenedLabel : 'Not opened yet' }}{{ IsPinned ? ' · Pinned' : '' }}</span><button type="button" class="btn ghost sm" data-act="pin-doc" [attr.aria-pressed]="IsPinned" (click)="PinToggled.emit(!IsPinned)" data-testid="preview-pin"><mjc-icon Name="pin" /><span>{{ IsPinned ? 'Unpin' : 'Pin for me' }}</span></button></dd>
      </dl>
      <section class="col">
        <div class="sec-head"><h3 class="sec-title"><mjc-icon Name="file" /><span>Preview</span></h3>@if (canEdit) {<button type="button" class="btn sm" data-act="doc-edit" (click)="EditRequested.emit()" data-testid="preview-edit"><mjc-icon Name="edit" /><span>{{ IsNative ? 'Edit' : 'Edit in ' + EditApp }}</span></button>} @else if (FileId) {<button type="button" class="btn sm" (click)="OpenFileRequested.emit(FileId)" [disabled]="IsOpeningFile" data-testid="preview-open"><mjc-icon Name="file" /><span>{{ IsOpeningFile ? OpeningLabel : 'Open' }}</span></button>}</div>
        <div class="doc-preview" [style.white-space]="IsNative ? null : 'pre-wrap'" data-testid="preview-excerpt">@if (IsLoadingPreview) {<span class="muted">Loading preview…</span>} @else if (excerpt && IsNative) {<mj-markdown [data]="excerpt" [enableCollapsibleHeadings]="false" [OpenLinksInNewTab]="true"></mj-markdown>} @else if (excerpt) {{{ excerpt }}} @else {<span class="muted">No inline text preview available. Use Open to view the full file.</span>}</div>
      </section>
      <section class="col" data-testid="preview-versions">
        <div class="sec-head"><h3 class="sec-title"><mjc-icon Name="history" /><span>Version history ({{ Versions.length }})</span></h3>@if (CanChange && NewVersionRequested.observed) {<button type="button" class="btn sm" data-act="doc-newver" (click)="NewVersionRequested.emit()" data-testid="preview-new-version"><mjc-icon Name="upload" /><span>Upload new version</span></button>}</div>
        @if (Versions.length > 1 && CanChange) {
          <div class="form-field"><label for="ver-use">Version in use</label><select class="select" id="ver-use" (change)="onVersionInUse($event)" data-testid="preview-version-in-use">@for (x of Versions; track x.Number; let i = $index) {<option [value]="x.Number" [selected]="x.Number === activeVersion">Version {{ x.Number }}{{ i === 0 ? ' (latest)' : '' }} · {{ x.By }}</option>}</select><span class="t-xs muted">Everyone opens this version, and the Assistant answers from it. A new upload switches back to the latest.</span></div>
        }
        @if (isPinnedBack) {
          <div class="aud-note ext" data-testid="preview-pinned-back"><mjc-icon Name="info" /><span>Version {{ activeVersion }} is in use, not the latest (version {{ Versions[0].Number }}).</span></div>
        }
        @if (Versions.length > 0) {
          <ul class="ver-list in-drawer">
            @for (x of Versions; track x.Number; let i = $index) {
              <li><span class="ver-n">v{{ x.Number }}</span><span class="grow t-sm">{{ x.By }} · {{ x.When }}@if (x.Note) {<span class="muted" style="display:block">{{ x.Note }}</span>}</span>@if (i === 0) {<span class="chip">Latest</span>}@if (x.Number === activeVersion) {<span class="chip ok">In use</span>}</li>
            }
          </ul>
        }
      </section>
      <p class="t-sm muted row" style="align-items:flex-start" data-testid="preview-assistant"><mjc-icon Name="spark" /><span>{{ assistantNote }}</span></p>
      <ng-container ngProjectAs="[dlgFoot]">
        @if (showShare) {
          <button type="button" class="btn shared-cta sm" data-act="share" [title]="'Share with ' + ClientOrgName" (click)="onShare()" data-testid="preview-share"><mjc-icon Name="eye" /><span>{{ ShareButtonLabel || 'Share…' }}</span></button>
        } @else if (showUnshare) {
          <button type="button" class="btn sm" data-act="unshare" (click)="UnshareRequested.emit()" data-testid="preview-unshare"><mjc-icon Name="lock" /><span>Unshare…</span></button>
        }
        @if (CanDiscuss) {
          <button type="button" class="btn sm" data-act="discuss-item" (click)="DiscussRequested.emit()" data-testid="preview-discuss"><mjc-icon Name="chat" /><span>Discuss</span></button>
        }
        @if (CanChange) {
          <button type="button" class="btn ghost sm" style="margin-left:auto;color:var(--mj-status-error-text)" data-act="doc-delete" (click)="DeleteRequested.emit()" data-testid="preview-delete"><mjc-icon Name="trash" /><span>Delete</span></button>
        }
        <button type="button" class="btn sm" [style.margin-left]="CanChange ? null : 'auto'" data-act="dlg-close" (click)="dlg.Close()" data-testid="preview-close">Close</button>
      </ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabItemPreviewComponent {
  @Input() public Kind: FileKind = 'doc';
  @Input() public Title = '';
  /** Who added it and when ("Ada Lovell · Sep 24"), the drawer's Added line. */
  @Input() public Meta = '';
  /** The file's text, shown as its preview. */
  @Input() public Paragraphs: string[] = [];
  @Input() public Band: SpaceBand = 'Team';
  @Input() public BandLabel = '';
  @Input() public AudienceSubtitle = '';
  @Input() public StaffAvatars: AvatarItem[] = [];
  /** Whether the person may share this item: not offered for an item already Shared, or to a seat that can't promote. */
  @Input() public CanShare = true;
  @Input() public FlagCount = 0;
  @Input() public FlagTitle = '';
  @Input() public FlagDescription = '';
  @Input() public ShareButtonLabel = '';
  @Input() public RecentUses: RecentUseModel[] = [];
  @Input() public FileId = '';
  @Input() public IsOpeningFile = false;
  @Input() public OpeningLabel = 'Opening...';

  /** Firm staff see the audience chip and the names list; anyone else sees "Everyone in {space}". */
  @Input() public IsStaff = false;
  @Input() public SpaceName = '';
  /** The space's client organisation, when it has one. */
  @Input() public ClientOrgName = '';
  /** The firm's name, heading its half of the names list ("Meridian (4)"). */
  @Input() public TeamOrgName = '';
  /** The firm's people in the space. */
  @Input() public TeamPeople: readonly CollabFilePerson[] = [];
  /** The client's people in the space. */
  @Input() public ClientPeople: readonly CollabFilePerson[] = [];
  @Input() public Folder = '';
  /** The file's size, after the Added line ("3.4 MB"). */
  @Input() public Size = '';
  /** When the person last opened it ("yesterday", "Sep 24"); empty when they have not. */
  @Input() public OpenedLabel = '';
  @Input() public IsPinned = false;
  /** Whether the person may change this file: move, edit, upload a version, choose the version in use, delete. */
  @Input() public CanChange = false;
  /** Whether the person may stop sharing it: an item already Shared, by a seat that can. */
  @Input() public CanUnshare = false;
  /** Whether the person may start a conversation about it. */
  @Input() public CanDiscuss = false;
  /** A document made in Collaboration, edited in place. */
  @Input() public IsNative = false;
  /** The app an uploaded file opens in for editing ("Word"); empty when it can't be edited here. */
  @Input() public EditApp = '';
  /** Every version, newest first. */
  @Input() public Versions: readonly CollabFileVersion[] = [];
  /** The version everyone opens; null for the latest. */
  @Input() public VersionInUse: number | null = null;
  /** The Assistant is off in this space. */
  @Input() public AssistantOff = false;
  /** True while the host is loading the file's preview excerpt. */
  @Input() public IsLoadingPreview = false;

  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public ShareRequested = new EventEmitter<void>();
  @Output() public OpenFileRequested = new EventEmitter<string>();
  @Output() public UnshareRequested = new EventEmitter<void>();
  @Output() public MoveRequested = new EventEmitter<void>();
  /** Pin for me / Unpin: the new state. */
  @Output() public PinToggled = new EventEmitter<boolean>();
  @Output() public EditRequested = new EventEmitter<void>();
  @Output() public NewVersionRequested = new EventEmitter<void>();
  /** The version everyone should open from now on. */
  @Output() public VersionInUseChanged = new EventEmitter<number>();
  @Output() public DiscussRequested = new EventEmitter<void>();
  @Output() public DeleteRequested = new EventEmitter<void>();

  public get badge(): { Label: string; Class: string } {
    return FileBadgeOf(this.Kind);
  }

  /** Team only when the file is Team, or the space has no client to share with. */
  public get isTeamOnly(): boolean {
    return this.Band === 'Team' || !this.ClientOrgName.trim();
  }

  public get whoCount(): number {
    return this.isTeamOnly ? this.TeamPeople.length : this.TeamPeople.length + this.ClientPeople.length;
  }

  public get teamName(): string {
    return this.TeamOrgName.trim() || 'Team';
  }

  public get showShare(): boolean {
    return this.CanShare && this.Band === 'Team';
  }

  public get showUnshare(): boolean {
    return this.CanUnshare && this.Band === 'Shared';
  }

  public get canEdit(): boolean {
    return this.CanChange && (this.IsNative || !!this.EditApp);
  }

  public get excerpt(): string {
    return this.Paragraphs.map((p) => p.replace(/<\/?mark>/g, '').trim()).filter(Boolean).join('\n\n');
  }

  public get activeVersion(): number | null {
    if (this.Versions.length === 0) return null;
    return this.Versions.some((v) => v.Number === this.VersionInUse) ? this.VersionInUse : this.Versions[0].Number;
  }

  public get isPinnedBack(): boolean {
    return this.Versions.length > 0 && this.activeVersion !== this.Versions[0].Number;
  }

  public get assistantNote(): string {
    if (this.AssistantOff) return 'Assistant is off in this space.';
    if (this.isTeamOnly) return `Space Assistant uses this file only in answers to ${this.teamName} staff.`;
    return `Space Assistant can cite this file for anyone in ${this.SpaceName}.`;
  }

  public roleOf(person: CollabFilePerson): string {
    return (person.Role ?? '').split(' · ')[0].trim();
  }

  public onClose(): void {
    this.CloseRequested.emit();
  }

  public onShare(): void {
    this.ShareRequested.emit();
  }

  public onVersionInUse(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!Number.isNaN(value)) this.VersionInUseChanged.emit(value);
  }
}

import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { normalizeContributionKey } from '@mj-biz-apps/collaboration-core';
import type { SpaceOverviewCardDescriptor } from './base-space-type-ui-driver';
import type { ItemCardModel, ItemRowModel, NeedsYouItemModel, SpaceBand } from './types';
import { CollabAvatarComponent } from './avatar.component';
import { CollabBandChipComponent } from './band-chip.component';
import { CollabTypeTileComponent } from './type-tile.component';
import { CollabNeedsYouCardComponent } from './needs-you-card.component';
import { CollabItemCardComponent } from './item-card.component';
import { CollabItemRowComponent } from './item-row.component';
import { CollabAskBoxComponent } from './ask-box.component';
import { MJClickableDirective } from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

export interface RoomMiniMessage {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
  id?: string;
  senderName: string;
  senderInitials?: string;
  senderAvatarUrl?: string;
  senderColorClass?: string;
  isOutside?: boolean;
  isAssistant?: boolean;
  timestamp: string;
  text: string;
  hasMention?: boolean;
  mentionText?: string;
}

export interface SubSpaceSummary {  // case-violation-ok-legacy-back-compat: Legacy exported type contract (>14d) — renaming breaks consumers
  id: string;
  name: string;
  type: string;
  iconClass: string;
  color?: string;
  imageUrl?: string | null;
  description: string;
}

@Component({
  selector: 'mjc-space-overview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CollabAvatarComponent,
    CollabBandChipComponent,
    CollabTypeTileComponent,
    CollabNeedsYouCardComponent,
    CollabItemCardComponent,
    CollabItemRowComponent,
    CollabAskBoxComponent,
    MJClickableDirective,
    NgComponentOutlet,
  ],
  template: `
    <div class="page ov">
      <!-- Full-width Hero contributed cards above the 2-column grid -->
      @if (HeroContributedCards.length > 0) {
        <div class="ov-hero-slot" data-testid="overview-hero-slot">
          @for (card of HeroContributedCards; track card.key) {
            @if (card.component) {
              <ng-container *ngComponentOutlet="card.component; inputs: { SpaceId: SpaceId, Sequence: card.sortKey ?? 0 }"></ng-container>
            }
          }
        </div>
      }

      <div class="ov-grid">
        <div class="col">
          <!-- Attention / Needs-you strip -->
          @if (NeedsYouItems && NeedsYouItems.length > 0) {
            <div class="attn">
              @for (item of NeedsYouItems; track item.id) {
                <mjc-needs-you-card
                  [Item]="item"
                  [Variant]="item.variant"
                  [IconClass]="item.iconClass || ''"
                  [IsSpark]="item.isSpark || false"
                  [Title]="item.title"
                  [Subtitle]="item.subtitle"
                  [ActionLabel]="item.actionLabel"
                  (ActionRequested)="onNeedsYouAction(item)"
                />
              }
            </div>
          }

          <!-- Main-column contributed cards -->
          @if (MainContributedCards.length > 0) {
            <div class="ov-main-cards" data-testid="overview-main-slot">
              @for (card of MainContributedCards; track card.key) {
                @if (card.component) {
                  <ng-container *ngComponentOutlet="card.component; inputs: { SpaceId: SpaceId, Sequence: card.sortKey ?? 0 }"></ng-container>
                }
              }
            </div>
          }

          <!-- Dual-Band Mode: Shared Band + Optional Team Band -->
          @if (ShowLibraryLink && HasSharedBand) {
            <div class="card band-card shared-band" data-testid="overview-shared-band">
              <div class="band-h">
                <span class="band-ic">
                  <i class="fa-solid fa-eye" aria-hidden="true"></i>
                </span>
                <div class="grow">
                  <div class="fw7 fs14">{{ SharedTitle }}</div>
                  <div class="fs12 band-sub">{{ SharedSubtitle }}</div>
                </div>
                @if (ShowPreviewAs && ClientPersonaName) {
                  <a class="link fs12 preview-link" [mjClickable]="'Preview as ' + ClientPersonaName" (click)="onPreviewAsPersona($event)">
                    <i class="fa-solid fa-eye" aria-hidden="true"></i>&nbsp;Preview as {{ ClientPersonaName }}
                  </a>
                } @else {
                  <a class="link fs12 open-lib-link" [mjClickable]="'Open library'" (click)="onOpenLibrary($event)">Open library</a>
                }
              </div>

              @if (SharedItems.length === 0) {
                <div class="quick-empty-strip" data-testid="overview-shared-empty">
                  <span class="quick-empty-ic"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></span>
                  <span class="quick-empty-copy">No shared documents yet</span>
                  <div class="quick-empty-actions">
                    @if (CanUpload) {
                      <button type="button" class="quick-action-btn" (click)="onUploadRequested($event)">
                        <i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i>
                        <span>Upload</span>
                      </button>
                    }
                    <button type="button" class="quick-action-link" (click)="onOpenLibrary($event)">Open library</button>
                  </div>
                </div>
              } @else {
                <div class="deliv-grid">
                  @for (item of SharedItems; track item.id) {
                    <mjc-item-card
                      [Item]="item"
                      [Title]="item.title"
                      [Meta]="item.meta"
                      [Stamp]="item.stamp"
                      [Kind]="item.kind"
                      [Openers]="item.openers"
                      [CitationCount]="item.citationCount"
                      [IsImage]="item.isImage || false"
                      (ItemSelectRequested)="onItemSelected(item)"
                    />
                  }
                </div>
              }
            </div>

            @if (CanSeeTeamSide) {
              <div class="card band-card team-band" data-testid="overview-team-band">
                <div class="band-h">
                  <span class="band-ic team">
                    <i class="fa-solid fa-lock" aria-hidden="true"></i>
                  </span>
                  <div class="grow">
                    <div class="fw7 fs14">Team only</div>
                    <div class="fs12 muted">{{ FirmName ? 'Only ' + FirmName + ' staff' : 'Only the team can see these' }} · {{ TeamTotalCount || TeamItems.length }} {{ (TeamTotalCount || TeamItems.length) === 1 ? 'item' : 'items' }} · never quoted to {{ ClientOrgName || 'outside participants' }}</div>
                  </div>
                  <a class="link fs12 open-lib-link" [mjClickable]="'Open library'" (click)="onOpenLibrary($event)">Open library</a>
                </div>

                @if (TeamItems.length === 0) {
                  <div class="quick-empty-strip" data-testid="overview-team-empty">
                    <span class="quick-empty-ic team"><i class="fa-solid fa-lock" aria-hidden="true"></i></span>
                    <span class="quick-empty-copy">No team documents yet</span>
                    <div class="quick-empty-actions">
                      @if (CanUpload) {
                        <button type="button" class="quick-action-btn" (click)="onUploadRequested($event)">
                          <i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i>
                          <span>Upload</span>
                        </button>
                      }
                      <button type="button" class="quick-action-link" (click)="onOpenLibrary($event)">Open library</button>
                    </div>
                  </div>
                } @else {
                  <div class="trows">
                    @for (item of TeamItems; track item.id) {
                      <mjc-item-row
                        [Item]="item"
                        [Title]="item.title"
                        [Author]="item.author"
                        [Timestamp]="item.timestamp"
                        [Kind]="item.kind"
                        [FlagCount]="item.flagCount"
                        [StatusLabel]="item.statusLabel"
                        [CanShare]="item.canShare !== false"
                        (RowSelectRequested)="onItemSelected(item)"
                        (ShareRequested)="onShareRequested(item)"
                      />
                    }
                  </div>
                }
              </div>
            }
          }

          <!-- Single-Band Team-Only Mode: Unified Space Documents Surface (Zero Shared Box) -->
          @if (ShowLibraryLink && !HasSharedBand && CanSeeTeamSide) {
            <div class="card band-card unified-band" data-testid="overview-unified-band">
              <div class="band-h">
                <span class="band-ic team">
                  <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
                </span>
                <div class="grow">
                  <div class="unified-title-line">
                    <span class="fw7 fs14">Space documents</span>
                    <mjc-band-chip Band="Team" Label="Team only" />
                  </div>
                  <div class="fs12 muted">{{ FirmName ? 'Only ' + FirmName + ' staff' : 'Only the team can see these' }} · {{ UnifiedDocumentCount }} {{ UnifiedDocumentCount === 1 ? 'item' : 'items' }}</div>
                </div>
                <a class="link fs12 open-lib-link" [mjClickable]="'Open library'" (click)="onOpenLibrary($event)">Open library</a>
              </div>

              @if (SharedItems.length === 0 && TeamItems.length === 0) {
                <div class="quick-empty-strip" data-testid="overview-unified-empty">
                  <span class="quick-empty-ic team"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></span>
                  <span class="quick-empty-copy">No documents in this space yet</span>
                  <div class="quick-empty-actions">
                    @if (CanUpload) {
                      <button type="button" class="quick-action-btn" (click)="onUploadRequested($event)">
                        <i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i>
                        <span>Upload</span>
                      </button>
                    }
                    <button type="button" class="quick-action-link" (click)="onOpenLibrary($event)">Open library</button>
                  </div>
                </div>
              } @else {
                @if (SharedItems.length > 0) {
                  <div class="deliv-grid">
                    @for (item of SharedItems; track item.id) {
                      <mjc-item-card
                        [Item]="item"
                        [Title]="item.title"
                        [Meta]="item.meta"
                        [Stamp]="item.stamp"
                        [Kind]="item.kind"
                        [Openers]="item.openers"
                        [CitationCount]="item.citationCount"
                        [IsImage]="item.isImage || false"
                        (ItemSelectRequested)="onItemSelected(item)"
                      />
                    }
                  </div>
                }
                @if (TeamItems.length > 0) {
                  <div class="trows">
                    @for (item of TeamItems; track item.id) {
                      <mjc-item-row
                        [Item]="item"
                        [Title]="item.title"
                        [Author]="item.author"
                        [Timestamp]="item.timestamp"
                        [Kind]="item.kind"
                        [FlagCount]="item.flagCount"
                        [StatusLabel]="item.statusLabel"
                        [CanShare]="false"
                        (RowSelectRequested)="onItemSelected(item)"
                        (ShareRequested)="onShareRequested(item)"
                      />
                    }
                  </div>
                }
              }
            </div>
          }

          <!-- Sub-spaces -->
          @if ((SubSpaces && SubSpaces.length > 0) || CanAddSubSpace) {
            <div class="card sub-card">
              <div class="card-h">
                <span class="h3">Inside {{ SpaceName }}</span>
                @if (CanAddSubSpace) {
                  <a class="link add-sub-link" [mjClickable]="'Add a sub-space'" (click)="onNewSubSpace($event)">+ Sub-space</a>
                }
              </div>
              @if (!SubSpaces || SubSpaces.length === 0) {
                <div class="quick-empty-strip compact-sub">
                  <span class="quick-empty-copy">No sub-spaces yet.</span>
                </div>
              } @else {
                <div class="sub-grid">
                  @for (sub of SubSpaces; track sub.id) {
                    <div class="sub-row" [mjClickable]="sub.name" (click)="onSubSpaceSelected(sub)">
                      <mjc-type-tile [IconClass]="sub.iconClass" [Color]="sub.color" [ImageUrl]="sub.imageUrl || null" Size="lg" />
                      <div class="grow">
                        <div class="fw6 fs13">{{ sub.name }}</div>
                        @if (sub.description) {
                          <div class="fs12 muted sub-desc">{{ sub.description }}</div>
                        }
                      </div>
                      <i class="fa-solid fa-chevron-right muted fs12" aria-hidden="true"></i>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>

        <div class="col">
          <!-- Ask Box -->
          @if (CanStartConversation && AgentAvailable) {
            <mjc-ask-box
              #askBox
              [Title]="'Ask about ' + SpaceName"
              [Suggestions]="AskSuggestions"
              [IsSubmitting]="IsSubmittingAsk"
              (AskRequested)="onAskRequested($event)"
            />
          } @else if (CanStartConversation) {
            <div class="card ask-unavailable" role="status">No assistant is available in this space right now.</div>
          }

          <!-- Rail-column contributed cards (default when placement is omitted or 'rail') -->
          @if (RailContributedCards.length > 0) {
            <div class="ov-rail-cards" data-testid="overview-rail-slot">
              @for (card of RailContributedCards; track card.key) {
                @if (card.component) {
                  <ng-container *ngComponentOutlet="card.component; inputs: { SpaceId: SpaceId, Sequence: card.sortKey ?? 0 }"></ng-container>
                }
              }
            </div>
          }

          <!-- What the space's type keeps of its own (a subtype), read-only; drawn by the host -->
          @if (HasAbout) {
            <div class="card about-card">
              <div class="card-h">
                <span class="h3">{{ AboutTitle || 'About' }}</span>
              </div>
              <div class="about-fields">
                <ng-content select="[mjcAbout]"></ng-content>
              </div>
            </div>
          }

          <!-- Discussion Card -->
          @if (ShowChatLink) {
            <div class="card room-card">
              <div class="card-h">
                <span class="h3">Discussion</span>
                <mjc-band-chip [Band]="DiscussionBand" [Label]="(DiscussionBand === 'Team' ? 'Team only' : 'Everyone') + ' · ' + AudienceCount" />
                <a class="link open-chat-link" [mjClickable]="'Open chat'" (click)="onOpenChat($event)">Open chat</a>
              </div>
              @if (RoomMessages.length === 0) {
                <div class="quick-empty-strip compact-chat" data-testid="overview-chat-empty">
                  <span class="quick-empty-ic"><i class="fa-solid fa-comments" aria-hidden="true"></i></span>
                  <span class="quick-empty-copy">{{ CanStartConversation ? 'No messages yet' : 'No recent messages' }}</span>
                  @if (CanStartConversation) {
                    <button type="button" class="quick-action-link" (click)="onOpenChat($event)">Start chat</button>
                  }
                </div>
              } @else {
                <div class="mini-msgs">
                  @for (msg of RoomMessages; track msg.id || $index) {
                    <div class="mm">
                      @if (msg.isAssistant) {
                        <span class="ai-av sm">
                          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
                            <path d="M12 2.5c.4 3.9 1.5 6.2 3.1 7.6 1.4 1.3 3.5 2 6.4 2.4-2.9.4-5 1.1-6.4 2.4-1.6 1.4-2.7 3.7-3.1 7.6-.4-3.9-1.5-6.2-3.1-7.6-1.4-1.3-3.5-2-6.4-2.4 2.9-.4 5-1.1 6.4-2.4 1.6-1.4 2.7-3.7 3.1-7.6z"/>
                            <path d="M19 1.8c.15 1.3.5 2 1.05 2.5.5.45 1.2.7 2.2.85-1 .15-1.7.4-2.2.85-.55.5-.9 1.2-1.05 2.5-.15-1.3-.5-2-1.05-2.5-.5-.45-1.2-.7-2.2-.85 1-.15 1.7-.4 2.2-.85.55-.5.9-1.2 1.05-2.5z" opacity=".8"/>
                          </svg>
                        </span>
                      } @else {
                        <mjc-avatar
                          [Avatar]="{ initials: msg.senderInitials || '', avatarUrl: msg.senderAvatarUrl, colorClass: msg.senderColorClass || 'c1', isOutside: msg.isOutside }"
                          Size="sm"
                        />
                      }
                      <div class="grow">
                        <div class="fs12">
                          <b>{{ msg.senderName }}</b>
                          <span class="muted timestamp">&nbsp;{{ msg.timestamp }}</span>
                        </div>
                        <div class="fs12-5 secondary clamp">
                          @if (msg.hasMention) {
                            <span class="mention">{{ msg.mentionText }}</span><span>&nbsp;</span>
                          }
                          <span>{{ msg.text }}</span>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: [COLLAB_TOKENS_CSS, `
    :host {
      display: block;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      color: var(--mj-text-primary);
      font-family: var(--mj-font-family, Inter, sans-serif);
      font-size: 14px;
      line-height: var(--mjc-line-height);
      container-type: inline-size;
    }

    .ov {
      padding: 18px 24px 28px;
    }

    .ov-hero-slot {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin-bottom: 18px;
      width: 100%;
      min-width: 0;
    }

    .ov-main-cards,
    .ov-rail-cards {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-width: 0;
    }

    .ov-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      gap: 18px;
    }

    @media (max-width: 960px) {
      .ov-grid {
        grid-template-columns: 1fr;
      }
    }

    @container (max-width: 820px) {
      .ov-grid {
        grid-template-columns: 1fr;
      }
    }

    .col {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-width: 0;
    }

    .attn {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 10px;
    }

    .card {
      border-radius: var(--mj-radius-lg);
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      box-shadow: var(--mj-shadow-sm);
    }

    .ask-unavailable {
      padding: 12px 14px;
      font-size: 12.5px;
      color: var(--mj-text-muted);
    }

    .band-card {
      overflow: hidden;
    }

    .band-h {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 16px;
    }

    .shared-band {
      border-color: var(--mjc-shared-border);

      .band-h {
        background: linear-gradient(90deg, var(--mjc-shared-bg), var(--mj-bg-surface));
        border-bottom: 1px solid var(--mjc-shared-border);
      }
    }

    .band-sub {
      color: var(--mjc-shared);
    }

    .band-ic {
      width: 30px;
      height: 30px;
      border-radius: var(--mj-radius-md);
      display: grid;
      place-items: center;
      color: var(--mjc-on-strong);
      background: var(--mjc-shared-strong);
      font-size: 13px;
      flex: none;

      &.team {
        background: var(--mjc-team-strong);
      }
    }

    .team-band {
      .band-h {
        border-bottom: 1px solid var(--mj-border-default);
        background: repeating-linear-gradient(135deg, var(--mj-bg-surface-card) 0 8px, var(--mj-bg-surface) 8px 16px);
      }
    }

    .unified-band {
      .band-h {
        border-bottom: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-card);
      }
    }

    .unified-title-line {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Compact 1-Row Quick-Start Empty Strip (~48px tall, zero giant dropzones) */
    .quick-empty-strip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 16px;
      min-height: 46px;
      box-sizing: border-box;
      background: var(--mj-bg-surface);
      flex-wrap: wrap;
    }
    .quick-empty-strip.compact-chat,
    .quick-empty-strip.compact-sub {
      padding: 6px 16px 12px;
      min-height: 38px;
    }
    .quick-empty-ic {
      width: 26px;
      height: 26px;
      border-radius: var(--mj-radius-sm);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--mj-bg-surface-sunken);
      color: var(--mj-text-muted);
      font-size: 12px;
      flex-shrink: 0;
    }
    .quick-empty-ic.team {
      color: var(--mjc-team);
    }
    .quick-empty-copy {
      font-size: 12.5px;
      color: var(--mj-text-secondary);
      flex: 1;
      min-width: 120px;
    }
    .quick-empty-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      flex-shrink: 0;
    }
    .quick-action-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: var(--mj-radius-md);
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface-card);
      color: var(--mj-text-primary);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .quick-action-btn:hover {
      background: var(--mj-bg-surface-hover);
      border-color: var(--mj-brand-primary);
      color: var(--mj-brand-primary);
    }
    .quick-action-link {
      border: 0;
      background: transparent;
      padding: 4px 6px;
      color: var(--mj-brand-primary);
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
    }
    .quick-action-link:hover {
      text-decoration: underline;
    }

    .deliv-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 12px;
      padding: 14px 16px 16px;
    }

    .trows {
      padding: 4px 8px 8px;
    }

    .about-fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px 24px;
      padding: 4px 18px 16px;
    }

    .card-h {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px 8px;
    }

    .h3 {
      font-size: 13.5px;
      font-weight: 700;
      color: var(--mj-text-primary);
      margin: 0;
    }

    .link {
      color: var(--mj-brand-primary);
      text-decoration: none;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      margin-left: auto;

      &:hover {
        text-decoration: underline;
      }
    }

    .mini-msgs {
      padding: 2px 16px 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .mm {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }

    .clamp {
      display: -webkit-box;
      -webkit-line-clamp: 1;
      -webkit-box-orient: vertical;
      overflow: hidden;
      font-size: 12px;
      line-height: 1.4;
    }

    .mention {
      color: var(--mj-brand-primary);
      background: color-mix(in srgb, var(--mj-brand-primary) 12%, transparent);
      padding: 1px 5px;
      border-radius: var(--mj-radius-sm);
      font-weight: 600;
      font-size: 11.5px;
      display: inline-block;
      margin-right: 2px;
    }

    .sub-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 10px;
      padding: 4px 16px 14px;
    }

    .sub-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: var(--mj-radius-md);
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface-card);
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .sub-row:hover {
      border-color: var(--mj-brand-primary);
      background: var(--mj-bg-surface-hover);
    }
    .sub-desc {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .grow {
      flex: 1;
      min-width: 0;
    }

    .row {
      display: flex;
      align-items: center;
    }

    .fw6 { font-weight: 600; }
    .fw7 { font-weight: 700; }
    .fs11 { font-size: 11px; }
    .fs12 { font-size: 12px; }
    .fs12-5 { font-size: 12.5px; }
    .fs13 { font-size: 13px; }
    .fs14 { font-size: 14px; }
    .muted { color: var(--mj-text-muted); }
    .secondary { color: var(--mj-text-secondary); }

    .ai-av.sm {
      width: 18px;
      height: 18px;
      font-size: 9px;
      border-radius: var(--mj-radius-sm);
      display: inline-grid;
      place-items: center;
      background: linear-gradient(135deg, var(--mjc-ai-from), var(--mjc-ai-to));
      color: var(--mj-text-inverse);
      flex: none;
    }

    @media (max-width: 640px) {
      .ov {
        padding: 12px 14px 20px;
      }
      .band-h {
        flex-wrap: wrap;
        padding: 10px 12px;
        gap: 8px 10px;
      }
      .band-h .grow {
        flex: 1 1 calc(100% - 42px);
      }
      .band-h .link {
        margin-left: 0;
      }
      .card-h {
        flex-wrap: wrap;
        padding: 10px 12px 8px;
        gap: 6px 8px;
      }
      .deliv-grid,
      .attn,
      .sub-grid,
      .about-fields {
        grid-template-columns: 1fr;
      }
      .deliv-grid {
        padding: 12px;
      }
      .quick-empty-strip {
        padding: 10px 12px;
      }
      .quick-empty-actions {
        margin-left: 0;
      }
    }
  `],
})
export class CollabSpaceOverviewComponent {
  @Input() public SpaceName = '';
  @Input() public SpaceId = '';
  /** False when the space's type has no Library (or Chat): the entry points to it aren't offered. */
  @Input() public ShowLibraryLink = true;
  @Input() public ShowChatLink = true;
  /** False for Team-only spaces where outside sharing is not enabled: renders a single unified Space documents surface instead of a Shared + Team split. */
  @Input() public HasSharedBand = true;
  /** True when the current viewer may upload files directly from the Overview quick-start strip. */
  @Input() public CanUpload = false;
  /** Cards the space's type, and other apps, add to the Overview. Each is mounted as a component. */
  @Input() public ContributedCards: readonly SpaceOverviewCardDescriptor[] = [];

  /** The contributed cards this viewer may see, one per key: a driver may append what an earlier one already gave, and a key draws once. */
  public get UniqueContributedCards(): readonly SpaceOverviewCardDescriptor[] {
    const seen = new Set<string>();
    return this.ContributedCards.filter((card) => {
      // A card that doesn't say its side is a Team card: it doesn't reach someone who can't see the Team band
      if ((card.side ?? 'Team') === 'Team' && !this.CanSeeTeamSide) return false;
      const key = normalizeContributionKey(card.key);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /** Full-width cards rendered above the 2-column grid (`placement === 'hero'`). */
  public get HeroContributedCards(): readonly SpaceOverviewCardDescriptor[] {
    return this.UniqueContributedCards.filter((card) => card.placement === 'hero');
  }

  /** Cards rendered in the wide primary left column (`placement === 'main'`). */
  public get MainContributedCards(): readonly SpaceOverviewCardDescriptor[] {
    return this.UniqueContributedCards.filter((card) => card.placement === 'main');
  }

  /** Cards rendered in the right rail column (`placement === 'rail'` or omitted). */
  public get RailContributedCards(): readonly SpaceOverviewCardDescriptor[] {
    return this.UniqueContributedCards.filter((card) => !card.placement || card.placement === 'rail');
  }
  /** The space's type keeps details of its own (a subtype): the host draws them, read-only, in the `[mjcAbout]` slot. */
  @Input() public HasAbout = false;
  @Input() public AboutTitle = '';
  @Input() public FirmName = '';
  @Input() public ClientOrgName = '';
  @Input() public ClientPersonaName = '';
  @Input() public AudienceCount = 0;
  /** Everyone who can see the Shared band, whichever conversation is open: the Shared card counts these. */
  @Input() public SharedAudienceCount = 0;

  @Input() public SharedBandTitle = '';
  @Input() public SharedBandSubtitle = '';
  /** "Preview as" and "+ Sub-space" are offered only when the host builds them (the preview and the sub-space dialog come later). */
  @Input() public ShowPreviewAs = false;
  @Input() public CanAddSubSpace = false;
  /** False for a seat that can't see the Team band: the Team card is not drawn for them at all. */
  @Input() public CanSeeTeamSide = false;

  @Input() public NeedsYouItems: NeedsYouItemModel[] = [];
  @Input() public SharedItems: ItemCardModel[] = [];
  @Input() public TeamItems: ItemRowModel[] = [];
  @Input() public TeamTotalCount = 0;
  @Input() public RoomMessages: RoomMiniMessage[] = [];
  @Input() public SubSpaces: SubSpaceSummary[] = [];
  @Input() public AskSuggestions: string[] = [];
  @Input() public CanStartConversation = false;
  /** False when no assistant is Active for this space, so the ask box (which asks one) is not offered. */
  @Input() public AgentAvailable = true;
  @Input() public IsSubmittingAsk = false;
  @Input() public DiscussionBand: SpaceBand = 'Shared';

  @ViewChild('askBox') public askBoxComponent?: CollabAskBoxComponent;  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility

  @Output() public NeedsYouActionRequested = new EventEmitter<NeedsYouItemModel>();
  @Output() public ItemSelectRequested = new EventEmitter<ItemCardModel | ItemRowModel>();
  @Output() public ShareRequested = new EventEmitter<ItemRowModel>();
  @Output() public PreviewAsRequested = new EventEmitter<string>();
  @Output() public OpenLibraryRequested = new EventEmitter<void>();
  @Output() public UploadRequested = new EventEmitter<void>();
  @Output() public OpenChatRequested = new EventEmitter<void>();
  @Output() public NewSubSpaceRequested = new EventEmitter<void>();
  @Output() public SubSpaceSelectRequested = new EventEmitter<SubSpaceSummary>();
  @Output() public AskRequested = new EventEmitter<string>();

  /** The Shared card's title: what the host set, else who the space is shared with. */
  public get SharedTitle(): string {
    if (this.SharedBandTitle) return this.SharedBandTitle;
    return this.ClientOrgName ? `Shared with ${this.ClientOrgName}` : 'Shared with everyone in this space';
  }

  public get SharedSubtitle(): string {
    if (this.SharedBandSubtitle) return this.SharedBandSubtitle;
    return `${this.SharedAudienceCount} ${this.SharedAudienceCount === 1 ? 'person' : 'people'} can see these`;
  }

  /** Total document count shown on a single-band Team-only space (covers both published and working items). */
  public get UnifiedDocumentCount(): number {
    return this.SharedItems.length + (this.TeamTotalCount || this.TeamItems.length);
  }

  public clearAskBox(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.askBoxComponent?.clear();
  }

  public onNeedsYouAction(item: NeedsYouItemModel): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.NeedsYouActionRequested.emit(item);
  }

  public onItemSelected(item: ItemCardModel | ItemRowModel): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.ItemSelectRequested.emit(item);
  }

  public onShareRequested(item: ItemRowModel): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.ShareRequested.emit(item);
  }

  public onPreviewAsPersona(event?: MouseEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event?.preventDefault();
    this.PreviewAsRequested.emit(this.ClientPersonaName.toLowerCase());
  }

  public onOpenLibrary(event?: MouseEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event?.preventDefault();
    this.OpenLibraryRequested.emit();
  }

  public onUploadRequested(event?: MouseEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event?.preventDefault();
    this.UploadRequested.emit();
  }

  public onOpenChat(event?: MouseEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event?.preventDefault();
    this.OpenChatRequested.emit();
  }

  public onNewSubSpace(event?: MouseEvent): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    event?.preventDefault();
    this.NewSubSpaceRequested.emit();
  }

  public onSubSpaceSelected(sub: SubSpaceSummary): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.SubSpaceSelectRequested.emit(sub);
  }

  public onAskRequested(query: string): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    this.AskRequested.emit(query);
  }
}

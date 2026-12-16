// @vitest-environment jsdom
import '@angular/compiler';
import { Component, ContentChildren, EventEmitter, QueryList, type TemplateRef, type Type } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installBrowserStandIns } from './__tests__/browser-stand-ins.ts';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  MJButtonDirective,
  MJConfirmService,
  MJMenuComponent,
  MJMenuItemComponent,
  MJMenuTriggerDirective,
} from '@memberjunction/ng-ui-components';
import type { UserInfo } from '@memberjunction/core';
import {
  type AfterAgentTurnEventArgs,
  type AgentTurnRoute,
  type BeforeAgentTurnEventArgs,
  ChatSlotDirective,
  ConversationStreamingService,
  ResolveAgentTurn,
} from '@memberjunction/ng-conversations';
import { CollabAvatarComponent } from './avatar.component.ts';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import { CollabBandChipComponent } from './band-chip.component.ts';
import { CollabItemRowComponent } from './item-row.component.ts';
import { CollabChatScopeBarComponent, CollabSpaceChatComponent } from './space-chat.component.ts';
import { CollabChatReadonlyBarComponent } from './chat-files-scope-panel.component.ts';
import { CollabNewConversationDialogComponent } from './new-conversation-dialog.component.ts';
import { CollabHomeListComponent, type HomeListRow } from './home-list.component.ts';
import { CollabNewSpaceDialogComponent, type NewSpaceTypeOption } from './new-space-dialog.component.ts';
import { CollabShareCheckDialogComponent } from './share-check-dialog.component.ts';
import { CollabSpaceOverviewComponent } from './space-overview.component.ts';
import { CollabSpaceHeaderComponent } from './space-header.component.ts';
import { CollabSpaceTabsComponent } from './space-tabs.component.ts';
import { CollabSpaceRailComponent } from './space-rail.component.ts';
import { UserInfoEngine } from '@memberjunction/core-entities';
import { CollabSpaceSettingsComponent } from './space-settings.component.ts';
import { CollabUploadDialogComponent, type CollabUploadSubmitPayload } from './upload-dialog.component.ts';
import { CollabItemPreviewComponent } from './item-preview.component.ts';
import { CollabShareCheckComponent } from './share-check.component.ts';
import { CollabSpacePeopleComponent } from './space-people.component.ts';
import { SpaceMeetingsTabComponent } from './space-meetings-tab.component.ts';
import type { FindingModel, SpaceMemberModel, SpaceSettingsModel } from './types';

const settings: SpaceSettingsModel = {
  id: 's1', name: 'Northwind', description: '', spaceType: 'Workspace', spaceTypeId: 't1', iconClass: 'fa-solid fa-briefcase', color: '#0076b6',
  backgroundImageUrl: '', inheritsMembership: true, agentRetrieval: 'Included', status: 'Active',
};

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  installBrowserStandIns();
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

/** What a browser does on Escape (or a click outside) in an open modal <dialog>: it closes it, which fires `close`. */
const escape = (host: HTMLElement): void => {
  host.querySelector('dialog')!.close();
};

describe('Settings, rendered', () => {
  function render(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(CollabSpaceSettingsComponent);
    fixture.componentRef.setInput('Settings', settings);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    return fixture;
  }

  it('shows read-only Settings with the note and Close, and no form, to someone who may only close', async () => {
    const fixture = render({ CanEdit: false, ReadOnlyNote: "You can close this space, but you can't change its settings." });
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain("You can close this space, but you can't change its settings.");
    expect(host.querySelector('[data-act="close-space"]')?.textContent?.trim()).toBe('Close space…');
    expect(host.querySelector('input')).toBeNull();
    expect(host.textContent).not.toContain('Save settings');
  });

  it('shows the form and Save, without a close button, to an owner who may configure but not close', async () => {
    const fixture = render({ CanEdit: true, CanChangeLifecycle: false });
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('input')).not.toBeNull();
    expect(host.textContent).toContain('Save settings');
    expect(host.textContent).not.toContain('Close space…');
  });

  it('disables Close and Reopen while a change is with the server', async () => {
    const fixture = render({ CanEdit: true, IsBusy: true });
    await fixture.whenStable();
    const ask = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-act="close-space"]')!;
    expect(ask.disabled).toBe(true);
    fixture.componentRef.setInput('IsBusy', false);
    fixture.detectChanges();
    expect(ask.disabled).toBe(false);
  });
});

describe('agent retrieval in Settings, rendered', () => {
  const radios = (host: HTMLElement) => Array.from(host.querySelectorAll<HTMLInputElement>('input[name="st-sg"]'));

  it("is offered only to someone who holds the Administer Spaces authorization: the rest see it off, with the reason", async () => {
    const without = TestBed.createComponent(CollabSpaceSettingsComponent);
    without.componentRef.setInput('Settings', settings);
    without.componentRef.setInput('CanEdit', true);
    await without.whenStable();
    const host = without.nativeElement as HTMLElement;
    expect(radios(host).length).toBeGreaterThan(0);
    expect(radios(host).every((radio) => radio.disabled)).toBe(true);
    expect(host.textContent).toContain('Only someone with the Administer Spaces authorization can change this.');
    // The radios are off: each one points a screen reader at the reason
    expect(radios(host).every((radio) => radio.getAttribute('aria-describedby') === 'settings-retrieval-note')).toBe(true);
    expect(host.querySelector('#settings-retrieval-note')?.textContent).toContain('Administer Spaces');
    without.destroy();

    const withIt = TestBed.createComponent(CollabSpaceSettingsComponent);
    withIt.componentRef.setInput('Settings', settings);
    withIt.componentRef.setInput('CanEdit', true);
    withIt.componentRef.setInput('CanAdminister', true);
    await withIt.whenStable();
    const allowed = withIt.nativeElement as HTMLElement;
    expect(radios(allowed).every((radio) => !radio.disabled)).toBe(true);
    expect(allowed.textContent).not.toContain('Only someone with the Administer Spaces authorization');
    expect(radios(allowed).length).toBeGreaterThan(0);
    expect(radios(allowed).some((radio) => radio.hasAttribute('aria-describedby'))).toBe(false);
  });
});

describe('the Team row, rendered', () => {
  it('keeps Share a control of its own: a key press on it does not reach a row control, and a click shares without selecting', async () => {
    const fixture = TestBed.createComponent(CollabItemRowComponent);
    fixture.componentRef.setInput('Title', 'Engagement letter');
    fixture.componentRef.setInput('CanShare', true);
    const shared = vi.fn();
    const selected = vi.fn();
    fixture.componentInstance.ShareRequested.subscribe(shared);
    fixture.componentInstance.RowSelectRequested.subscribe(selected);
    await fixture.whenStable();
    const share = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.share-btn')!;
    // Were the keyboard control on the whole row, this keydown would bubble to it and select the row
    share.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(selected).not.toHaveBeenCalled();
    share.click();
    expect(shared).toHaveBeenCalledTimes(1);
    expect(selected).not.toHaveBeenCalled();
  });

  it('selects the row from the keyboard through its name block', async () => {
    const fixture = TestBed.createComponent(CollabItemRowComponent);
    fixture.componentRef.setInput('Title', 'Engagement letter');
    const selected = vi.fn();
    fixture.componentInstance.RowSelectRequested.subscribe(selected);
    await fixture.whenStable();
    const block = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.open-block')!;
    block.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(selected).toHaveBeenCalledTimes(1);
  });
});

describe('the rail, rendered', () => {
  it('renders a persistent collapsible space tree without duplicate workspace tabs and auto-expands the active child space ancestors', async () => {
    const getSpy = vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockReturnValue(undefined);
    const setSpy = vi.spyOn(UserInfoEngine.Instance, 'SetSettingDebounced').mockImplementation(() => undefined);
    try {
      const fixture = TestBed.createComponent(CollabSpaceRailComponent);
      fixture.componentRef.setInput('ActiveNav', 'space');
      fixture.componentRef.setInput('ActiveSpaceId', 'child-room');
      fixture.componentRef.setInput('Spaces', [
        { id: 'parent-hub', name: 'Parent Hub', iconClass: 'fa-solid fa-building', level: 0, hasChildren: true, isExpanded: false },
        { id: 'child-room', name: 'Child Room', iconClass: 'fa-solid fa-rocket', level: 1, hasChildren: false, isExpanded: false },
      ]);
      fixture.detectChanges();
      await fixture.whenStable();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.textContent).not.toContain('WORKSPACE');
      expect(el.textContent).not.toContain('CONVERSATIONS');
      expect(el.textContent).toContain('Parent Hub');
      expect(el.textContent).toContain('Child Room');
      const activeNode = el.querySelector<HTMLElement>('.tree-item.active');
      expect(activeNode?.textContent).toContain('Child Room');

      // Collapse into 56px compact icon rail showing clickable space tiles, Home, and Jump buttons
      const toggleBtn = el.querySelector<HTMLButtonElement>('[data-testid="rail-collapse-toggle"]')!;
      toggleBtn.click();
      fixture.detectChanges();
      expect(el.querySelector('nav.appnav')?.classList.contains('collapsed')).toBe(true);
      expect(el.querySelectorAll('.collapsed-space-tile').length).toBe(2);
      expect(el.querySelector('[data-testid="rail-jump-btn"]')).not.toBeNull();
      expect(setSpy).toHaveBeenCalledWith(
        'Collaboration.SpaceRailPrefs',
        expect.stringContaining('"collapsed":true'),
      );
    } finally {
      getSpy.mockRestore();
      setSpy.mockRestore();
    }
  });

  it("badges My tasks with the viewer's own count", async () => {
    const getSpy = vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockReturnValue(undefined);
    try {
      const fixture = TestBed.createComponent(CollabSpaceRailComponent);
      fixture.componentRef.setInput('ActiveNav', 'home');
      fixture.componentRef.setInput('MyTaskCount', 0);
      fixture.detectChanges();
      const myTasks = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.nav-item')).find((b) => b.textContent?.includes('My tasks'))!;
      expect(myTasks().querySelector('.count')).toBeNull();
      fixture.componentRef.setInput('MyTaskCount', 3);
      fixture.detectChanges();
      expect(myTasks().querySelector('.count')?.textContent?.trim()).toBe('3');
    } finally {
      getSpy.mockRestore();
    }
  });

  it('auto-collapses to compact icon rail when user has access to only 1 space and no explicit preference is saved', async () => {
    const getSpy = vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockReturnValue(undefined);
    try {
      const fixture = TestBed.createComponent(CollabSpaceRailComponent);
      fixture.componentRef.setInput('ActiveNav', 'space');
      fixture.componentRef.setInput('ActiveSpaceId', 'solo-1');
      fixture.componentRef.setInput('Spaces', [
        { id: 'solo-1', name: 'Solo Space', iconClass: 'fa-solid fa-compass', level: 0, hasChildren: false, isExpanded: false },
      ]);
      const opened = vi.fn();
      fixture.componentInstance.SpaceOpenRequested.subscribe(opened);
      fixture.detectChanges();
      await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('nav.appnav')?.classList.contains('collapsed')).toBe(true);
    expect(el.textContent).toContain('Solo Space');
    const tile = el.querySelector<HTMLButtonElement>('.collapsed-space-tile')!;
    expect(tile.getAttribute('title')).toBe('Solo Space');
    tile.click();
    expect(opened).toHaveBeenCalledWith('solo-1');
    } finally {
      getSpy.mockRestore();
    }
  });
});

describe('space header and tabs, rendered', () => {
  it('renders accessible breadcrumbs with <nav><ol> and aria-current="page" on the terminal crumb', async () => {
    const fixture = TestBed.createComponent(CollabSpaceHeaderComponent);
    fixture.componentRef.setInput('Title', 'Project Room Alpha');
    fixture.componentRef.setInput('TypeName', 'Project');
    fixture.componentRef.setInput('Status', 'Active');
    fixture.componentRef.setInput('Breadcrumbs', [
      { label: 'Spaces' },
      { label: 'Parent Hub', spaceId: 'hub-1' },
      { label: 'Project Room Alpha' },
    ]);
    const selected = vi.fn();
    fixture.componentInstance.BreadcrumbSelectRequested.subscribe(selected);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const nav = el.querySelector('nav[aria-label="Breadcrumbs"]');
    expect(nav).not.toBeNull();
    const items = nav!.querySelectorAll('ol > li');
    expect(items.length).toBe(3);
    expect(items[2].querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Project Room Alpha');
    const parentBtn = items[1].querySelector<HTMLButtonElement>('button.crumb-link')!;
    parentBtn.click();
    expect(selected).toHaveBeenCalledWith({ label: 'Parent Hub', spaceId: 'hub-1' });
  });

  it('renders accessible horizontal tablist with aria-selected and inline counts', async () => {
    const fixture = TestBed.createComponent(CollabSpaceTabsComponent);
    fixture.componentRef.setInput('Tabs', [
      { id: 'Overview', label: 'Overview' },
      { id: 'Library', label: 'Documents', count: 5 },
      { id: 'Chat', label: 'Chat', count: 2 },
    ]);
    fixture.componentRef.setInput('ActiveTab', 'Library');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.length).toBe(3);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].querySelector('.c')?.textContent?.trim()).toBe('5');
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
  });
});

describe('space overview band-intelligence and compact empty states, rendered', () => {
  it('hides the Shared band completely and renders a single unified Team-only card when HasSharedBand is false', async () => {
    const fixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    fixture.componentRef.setInput('SpaceName', 'Internal Methodology Hub');
    fixture.componentRef.setInput('HasSharedBand', false);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('CanUpload', true);
    fixture.componentRef.setInput('SharedItems', []);
    fixture.componentRef.setInput('TeamItems', []);
    const uploadRequested = vi.fn();
    fixture.componentInstance.UploadRequested.subscribe(uploadRequested);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="overview-shared-band"]')).toBeNull();
    expect(el.textContent).not.toContain('Shared with everyone in this space');
    expect(el.querySelector('[data-testid="overview-unified-band"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="overview-unified-empty"]')).not.toBeNull();
    expect(el.querySelector('mj-empty-state')).toBeNull();

    el.querySelector<HTMLButtonElement>('[data-testid="overview-unified-empty"] .quick-action-btn')!.click();
    expect(uploadRequested).toHaveBeenCalledTimes(1);
  });

  it('renders both SharedItems and TeamItems inside the single unified card when HasSharedBand is false (e.g. StaffOnly space with published org docs)', async () => {
    const fixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    fixture.componentRef.setInput('SpaceName', 'Methodology Hub');
    fixture.componentRef.setInput('HasSharedBand', false);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('SharedItems', [
      { id: 'doc-pub-1', kind: 'doc', title: 'Reference Architecture Playbook', meta: 'Playbooks', stamp: 'Today' },
    ]);
    fixture.componentRef.setInput('TeamItems', [
      { id: 'doc-team-1', kind: 'doc', title: 'Draft Checklist', author: 'Ada', timestamp: '1h ago' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="overview-shared-band"]')).toBeNull();
    const unified = el.querySelector('[data-testid="overview-unified-band"]');
    expect(unified).not.toBeNull();
    expect(el.querySelector('[data-testid="overview-unified-empty"]')).toBeNull();
    expect(unified!.textContent).toContain('2 items');
    expect(unified!.textContent).toContain('Reference Architecture Playbook');
    expect(unified!.textContent).toContain('Draft Checklist');
  });

  it('uses compact 1-row quick-start strips instead of giant empty states when dual-band lists are empty', async () => {
    const fixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    fixture.componentRef.setInput('SpaceName', 'Client Engagement');
    fixture.componentRef.setInput('HasSharedBand', true);
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('SharedItems', []);
    fixture.componentRef.setInput('TeamItems', []);
    fixture.componentRef.setInput('RoomMessages', []);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="overview-shared-empty"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="overview-team-empty"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="overview-chat-empty"]')).not.toBeNull();
    expect(el.querySelector('mj-empty-state')).toBeNull();
  });
});

describe('the dialogs, rendered', () => {
  // The dialogs sit on the native <dialog> (mjc-dlg) now: Escape, the Tab trap and focus return are the browser's,
  // which jsdom does not model. What the dialogs themselves decide is checked here.
  it('names the share dialog by its title, draws one close button, and holds Share and Cancel in the footer', async () => {
    const fixture = TestBed.createComponent(CollabShareCheckDialogComponent);
    fixture.componentRef.setInput('Title', 'Share Engagement letter with the client');
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const dialog = host.querySelector('dialog')!;
    const titleId = dialog.getAttribute('aria-labelledby');
    expect(titleId).toMatch(/^mjc-dlg-title-/);
    expect(host.querySelector(`[id="${titleId}"]`)?.textContent).toContain('Share Engagement letter with the client');
    expect(host.querySelectorAll('[aria-label="Close"]')).toHaveLength(1);
    const actions = host.querySelector('.dlg-foot')!;
    expect(actions.textContent).toContain('Share');
    expect(actions.textContent).toContain('Cancel');
    expect(host.querySelector('.dlg-body')?.textContent).not.toContain('Cancel');
  });

  it('holds the upload and new-conversation footers in the dialog footer, not in the scrolling body', async () => {
    const upload = TestBed.createComponent(CollabUploadDialogComponent);
    const convo = TestBed.createComponent(CollabNewConversationDialogComponent);
    for (const fixture of [upload, convo]) {
      fixture.detectChanges();
      await fixture.whenStable();
      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelector('.dlg-foot')?.textContent).toContain('Cancel');
      expect(host.querySelector('.dlg-body')?.textContent).not.toContain('Cancel');
    }
  });

  it('tells the owner when the browser closes the new-conversation or share dialog, as it does on Escape', async () => {
    const convo = TestBed.createComponent(CollabNewConversationDialogComponent);
    const convoCancelled = vi.fn();
    convo.componentInstance.CancelRequested.subscribe(convoCancelled);
    convo.detectChanges();
    escape(convo.nativeElement as HTMLElement);
    expect(convoCancelled).toHaveBeenCalledTimes(1);
    convo.destroy();

    const share = TestBed.createComponent(CollabShareCheckDialogComponent);
    const shareCancelled = vi.fn();
    share.componentInstance.CancelRequested.subscribe(shareCancelled);
    share.detectChanges();
    await share.whenStable();
    escape(share.nativeElement as HTMLElement);
    expect(shareCancelled).toHaveBeenCalledTimes(1);
  });

  it('marks the control each dialog opens on: the first field, and in the share dialog Cancel, so that Enter right after it opens shares nothing', async () => {
    const convo = TestBed.createComponent(CollabNewConversationDialogComponent);
    convo.detectChanges();
    expect(Array.from((convo.nativeElement as HTMLElement).querySelectorAll('[autofocus]')).map((el) => el.id)).toEqual(['nt-t']);
    convo.destroy();

    const upload = TestBed.createComponent(CollabUploadDialogComponent);
    upload.detectChanges();
    expect(Array.from((upload.nativeElement as HTMLElement).querySelectorAll('[autofocus]')).map((el) => el.id)).toEqual(['up-file']);
    upload.destroy();

    const share = TestBed.createComponent(CollabShareCheckDialogComponent);
    share.detectChanges();
    await share.whenStable();
    const marked = Array.from((share.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[autofocus]'));
    expect(marked.map((el) => el.textContent?.trim())).toEqual(['Cancel']);
    expect(marked[0].getAttribute('type')).toBe('button');
  });
});

/**
 * Test components are declared without decorator syntax: the widgets' `tsconfig.json` leaves `*.test.ts` out, and the toolchain
 * reads `experimentalDecorators` from the tsconfig that covers a file, so a decorator here would reach Node uncompiled. Calling the
 * decorator is what `@Component` does.
 */
function declareComponent(target: Type<unknown>, metadata: Component): void {
  Component({ standalone: true, ...metadata })(target);
}

/** Stands in for MJ's chat area and keeps what the space bound to it, so a test can read the bindings that decide what the composer offers. */
class ChatAreaStub {
  /** The slots the space projects, by MJ's own directive: header, agentPresence, and messageExtra are drawn as MJ's chat area draws them. */
  @ContentChildren(ChatSlotDirective) public slots?: QueryList<ChatSlotDirective>;
  public get header(): TemplateRef<unknown> | null {
    return this.slots?.find((slot) => slot.SlotName === 'header')?.Template ?? null;
  }
  public get agentPresence(): TemplateRef<unknown> | null {
    return this.slots?.find((slot) => slot.SlotName === 'agentPresence')?.Template ?? null;
  }
  public get messageExtra(): TemplateRef<unknown> | null {
    return this.slots?.find((slot) => slot.SlotName === 'messageExtra')?.Template ?? null;
  }
  public get composerExtra(): TemplateRef<unknown> | null {
    return this.slots?.find((slot) => slot.SlotName === 'composerExtra')?.Template ?? null;
  }
  public AllowRealtime = true;
  /** MJ's chat area: when true, its own banner with `ReadOnlyMessage` replaces the composer, and pin, edit and delete follow. */
  public ReadOnly = false;
  public ReadOnlyMessage: string | null = null;
  public EnableDecisionRouting = false;
  public CollapseThreadReplies = false;
  public ShowAgentCharacter = false;
  public DisplayMessages: Record<string, unknown>[] = [];
  /** MJ's chat area names a reply after the agent that made it when this is null. */
  public assistantDisplayName: string | null = null;
  public BeforeAgentTurn = new EventEmitter<BeforeAgentTurnEventArgs>();
  public AfterAgentTurn = new EventEmitter<AfterAgentTurnEventArgs>();
  public OpenEntityRecord = new EventEmitter<unknown>();
  public BeforeArtifactPanelOpen = new EventEmitter<unknown>();
  public ComposerDraftConsumed = new EventEmitter<void>();
  public PendingMessageConsumed = new EventEmitter<void>();
}
declareComponent(ChatAreaStub, {
  selector: 'mj-conversation-chat-area',
  imports: [NgTemplateOutlet],
  template: `
    <ng-content></ng-content>
    <ng-container *ngTemplateOutlet="header"></ng-container>
    @for (m of DisplayMessages; track $index) {
      <ng-container *ngTemplateOutlet="messageExtra; context: { message: m }"></ng-container>
    }
    @if (ShowAgentCharacter && agentPresence) {
      <ng-container *ngTemplateOutlet="agentPresence"></ng-container>
    }
    <ng-container *ngTemplateOutlet="composerExtra"></ng-container>
  `,
  inputs: [
    'EnvironmentId', 'CurrentUser', 'ConversationId', 'ApplicationScope', 'ApplicationId', 'LinkedEntityId', 'LinkedRecordId', 'DefaultAgentId',
    'assistantDisplayName', 'ReadOnly', 'ReadOnlyMessage', 'AllowMentions', 'AllowEntityMentions', 'AllowSkillCommands', 'AllowAttachments', 'AllowRealtime',
    'CollapseThreadReplies', 'ShowAgentCharacter', 'AgentReplyMode', 'AllowedAgentIDs', 'EnableDecisionRouting', 'MentionPeople', 'AgentHistoryFrom',
    'AgentTurnHandler', 'AutoNameConversation', 'ComposerDraft', 'PendingMessage', 'PendingMessageConversationId',
  ],
  outputs: ['BeforeAgentTurn', 'AfterAgentTurn', 'OpenEntityRecord', 'BeforeArtifactPanelOpen', 'ComposerDraftConsumed', 'PendingMessageConsumed'],
});

const chatTestImports = [
  CollabAvatarComponent,
  CollabBandChipComponent,
  CollabChatScopeBarComponent,
  CollabChatReadonlyBarComponent,
  MJButtonDirective,
  MJMenuComponent,
  MJMenuItemComponent,
  MJMenuTriggerDirective,
  SharedGenericModule,
  ChatSlotDirective,
  ChatAreaStub,
];

/** MJ's status-push subscription, as the space's chat starts it. */
const streamingStub = { initialize: vi.fn() };
const provideStreamingStub = () => TestBed.overrideProvider(ConversationStreamingService, { useValue: streamingStub });

describe("a space's conversation, rendered", () => {
  it("offers no voice call: a call doesn't go through the turn that holds an agent to the conversation's audience", async () => {
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    fixture.componentRef.setInput('ConversationId', 'c1');
    fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Ada' } as unknown as UserInfo);
    fixture.detectChanges();
    await fixture.whenStable();
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area');
    expect(area).not.toBeNull();
    // MJ's chat area defaults AllowRealtime to true; the space must turn it off
    expect(area.injector.get(ChatAreaStub).AllowRealtime).toBe(false);
    // Multi-party space chats default Jev decision routing to off until a decision model and labelled corpus are configured
    expect(area.injector.get(ChatAreaStub).EnableDecisionRouting).toBe(false);
    // Space chats opt into collapsing thread replies under their parent message
    expect(area.injector.get(ChatAreaStub).CollapseThreadReplies).toBe(true);
  });

  it('exercises MJ client-side ResolveAgentTurn for thread replies under MentionOnly and person-only suppression under Always', () => {
    const baseCandidates = {
      MentionedAgentIds: [] as string[],
      MentionedUserIds: [] as string[],
      ReplyParentAgentId: null as string | null,
      ReplyParentIsHuman: false,
      ContinuityAgentId: 'a-sage',
      ConversationDefaultAgentId: 'a-sage',
      HostDefaultAgentId: 'a-sage',
      ConversationManagerAgentId: 'a-mgr',
    };
    const isKnown = (id: string) => id === 'a-sage' || id === 'a-mgr';

    // Under MentionOnly, replying to an AI message (ParentID) routes as ThreadReply without a mention
    const threadTarget = ResolveAgentTurn(
      { ...baseCandidates, ReplyParentAgentId: 'a-sage' },
      { ReplyMode: 'MentionOnly', AllowedAgentIDs: ['a-sage'] },
      isKnown,
    );
    expect(threadTarget).toEqual({ AgentId: 'a-sage', Route: 'ThreadReply' });

    // Under Always, tagging a person (@Person) without tagging an agent suppresses the turn
    const humanMentionTarget = ResolveAgentTurn(
      { ...baseCandidates, MentionedUserIds: ['u-bob'] },
      { ReplyMode: 'Always', AllowedAgentIDs: ['a-sage'] },
      isKnown,
    );
    expect(humanMentionTarget).toBeNull();

    // Under Always, replying to another person's message without tagging an agent suppresses the turn
    const humanReplyTarget = ResolveAgentTurn(
      { ...baseCandidates, ReplyParentIsHuman: true },
      { ReplyMode: 'Always', AllowedAgentIDs: ['a-sage'] },
      isKnown,
    );
    expect(humanReplyTarget).toBeNull();
  });
});

describe('New space, rendered', () => {
  const types: NewSpaceTypeOption[] = [
    { id: 't-board', name: 'Board', description: 'A governing body', iconClass: 'fa-solid fa-landmark', color: '#0076b6' },
    { id: 't-workspace', name: 'Workspace', description: '', iconClass: 'fa-solid fa-briefcase', color: '#059669' },
  ];
  const render = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(CollabNewSpaceDialogComponent);
    fixture.componentRef.setInput('Types', types);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  };

  it('asks the host for the kind that was picked, and does not select it itself', async () => {
    const fixture = render();
    await fixture.whenStable();
    const picked = vi.fn();
    fixture.componentInstance.TypeSelected.subscribe(picked);
    const radios = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[type="radio"]');
    radios[0].dispatchEvent(new Event('change'));
    expect(picked).toHaveBeenCalledWith('t-board');
    expect(fixture.componentInstance.SelectedTypeId).toBe('');
  });

  it('shows the refusal the server gave and keeps the dialog open', async () => {
    const fixture = render({ SelectedTypeId: 't-workspace', ErrorMessage: 'A board may not sit under a workspace.' });
    await fixture.whenStable();
    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('A board may not sit under a workspace.');
  });

  it('turns every control off while it saves, and ignores Cancel and Escape', async () => {
    const fixture = render({ SelectedTypeId: 't-workspace', IsSubmitting: true });
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const cancelled = vi.fn();
    fixture.componentInstance.CancelRequested.subscribe(cancelled);
    expect(Array.from(host.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')).every((i) => i.disabled)).toBe(true);
    host.querySelector<HTMLButtonElement>('[data-testid="new-space-cancel"]')!.click();
    expect(cancelled).not.toHaveBeenCalled();
    escape(host);
    expect(cancelled).not.toHaveBeenCalled();
  });

  it('says so when there is no kind to start', async () => {
    const fixture = render({ Types: [] });
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('There is no kind of space you can start.');
  });

  it('leaves focus on the kind that was chosen: an arrow key in a radio group picks, and the name comes next in the tab order', async () => {
    vi.useFakeTimers();
    const fixture = render();
    vi.runAllTimers();
    const radio = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type="radio"]')!;
    radio.focus();
    fixture.componentRef.setInput('SelectedTypeId', 't-workspace');
    fixture.detectChanges();
    vi.runAllTimers();
    expect(document.activeElement).toBe(radio);
  });
});

describe('A space\'s own details, rendered', () => {
  class SettingsHost {
    public settings = settings;
    public hasDetails = true;
    public editable = true;
    public dirty = false;
    public incomplete = false;
    public saving = false;
    public message = '';
    public error = '';
    public saved = vi.fn();
    public discarded = vi.fn();
  }
  declareComponent(SettingsHost, {
    imports: [CollabSpaceSettingsComponent],
    template: `
      <mjc-space-settings [Settings]="settings" [HasDetails]="hasDetails" DetailsTitle="Board details" [DetailsEditable]="editable"
        [DetailsDirty]="dirty" [DetailsIncomplete]="incomplete" [IsSavingDetails]="saving" [DetailsMessage]="message" [DetailsError]="error"
        (SaveDetailsRequested)="saved()" (DiscardDetailsRequested)="discarded()">
        <div mjcSettingsDetails id="projected-field">Term</div>
      </mjc-space-settings>`,
  });

  const renderSettings = async (over: Partial<SettingsHost> = {}) => {
    const fixture = TestBed.createComponent(SettingsHost);
    Object.assign(fixture.componentInstance, over);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };
  const buttonNamed = (host: HTMLElement, text: string): HTMLButtonElement | undefined =>
    Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(text));

  it('draws what the host projects under the details title, and no card when the space has none', async () => {
    const withDetails = await renderSettings();
    const host = withDetails.nativeElement as HTMLElement;
    expect(host.querySelector('#settings-details-title')?.textContent).toContain('Board details');
    // The heading names the card as a region: `aria-labelledby` on a plain div names nothing
    expect(host.querySelector('section[aria-labelledby="settings-details-title"]')).not.toBeNull();
    expect(host.querySelector('section[aria-labelledby="settings-details-title"] #projected-field')).not.toBeNull();
    const without = await renderSettings({ hasDetails: false });
    expect((without.nativeElement as HTMLElement).querySelector('#settings-details-title')).toBeNull();
  });

  it('holds Save and Discard off until a detail changes, and Save off while a required one is empty or a save is under way', async () => {
    const clean = await renderSettings();
    const cleanHost = clean.nativeElement as HTMLElement;
    expect(buttonNamed(cleanHost, 'Save details')!.disabled).toBe(true);
    expect(buttonNamed(cleanHost, 'Discard changes')!.disabled).toBe(true);
    const dirty = await renderSettings({ dirty: true });
    expect(buttonNamed(dirty.nativeElement, 'Save details')!.disabled).toBe(false);
    expect(buttonNamed(dirty.nativeElement, 'Discard changes')!.disabled).toBe(false);
    expect(buttonNamed((await renderSettings({ dirty: true, incomplete: true })).nativeElement, 'Save details')!.disabled).toBe(true);
    expect(buttonNamed((await renderSettings({ dirty: true, saving: true })).nativeElement, 'Saving')!.disabled).toBe(true);
  });

  it('asks the host to save or discard, and says what came of a save', async () => {
    const fixture = await renderSettings({ dirty: true, message: 'Details saved.' });
    const host = fixture.nativeElement as HTMLElement;
    buttonNamed(host, 'Save details')!.click();
    buttonNamed(host, 'Discard changes')!.click();
    expect(fixture.componentInstance.saved).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.discarded).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-testid="settings-subtype-details"] [role="status"]')?.textContent).toContain('Details saved.');
    const failed = await renderSettings({ error: 'Quorum must be between 1 and 100.' });
    expect((failed.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Quorum must be between 1 and 100.');
  });

  it('shows the details read-only, with no Save, to someone who may not change settings', async () => {
    const fixture = await renderSettings({ editable: false });
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('#projected-field')).not.toBeNull();
    expect(buttonNamed(host, 'Save details')).toBeUndefined();
  });

  it('shows an About card on the Overview only when the space has details, titled by the host', async () => {
    class OverviewHost {
      public has = true;
    }
    declareComponent(OverviewHost, {
      imports: [CollabSpaceOverviewComponent],
      template: `<mjc-space-overview [HasAbout]="has" AboutTitle="About this board"><span mjcAbout id="about-field">Term</span></mjc-space-overview>`,
    });
    const shown = TestBed.createComponent(OverviewHost);
    shown.detectChanges();
    await shown.whenStable();
    const host = shown.nativeElement as HTMLElement;
    expect(host.querySelector('.about-card')?.textContent).toContain('About this board');
    expect(host.querySelector('.about-card #about-field')).not.toBeNull();
    shown.componentInstance.has = false;
    shown.changeDetectorRef.markForCheck();
    shown.detectChanges();
    expect(host.querySelector('.about-card')).toBeNull();
  });
});

describe("Home's lists, rendered", () => {
  const rows: HomeListRow[] = [
    { key: 's1', title: 'Bea is invited as Contributor', detail: 'Invited Sep 28, 2026', spaceName: 'Northwind', iconClass: 'fa-solid fa-user-plus', actionLabel: 'Review on People' },
    { key: 's2', title: 'Cy is invited', detail: 'Waiting for an owner', spaceName: 'Board', iconClass: 'fa-solid fa-user-plus', actionLabel: 'Review on People' },
  ];
  const render = async (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(CollabHomeListComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };

  it('draws a button for each row, named by what it is, where it is and what it does, and selects the row by its key', async () => {
    const fixture = await render({ Id: 'approvals', Title: 'Invitations waiting on an owner', Rows: rows, TotalCount: 2 });
    const host = fixture.nativeElement as HTMLElement;
    const selected = vi.fn();
    fixture.componentInstance.RowSelected.subscribe(selected);
    expect(host.querySelector('section')?.getAttribute('aria-labelledby')).toBe('hl-title-approvals');
    const buttons = host.querySelectorAll<HTMLButtonElement>('.hl-row');
    expect(buttons).toHaveLength(2);
    // No `aria-label`: it would replace the visible text and leave out the detail line, so the text names the button
    expect(buttons[0].hasAttribute('aria-label')).toBe(false);
    for (const text of ['Bea is invited as Contributor', 'Invited Sep 28, 2026', 'Northwind', 'Review on People']) expect(buttons[0].textContent).toContain(text);
    buttons[1].click();
    expect(selected).toHaveBeenCalledWith('s2');
  });

  it('says how many there are in all when the rows are cut short, and not when they are all shown', async () => {
    const cut = await render({ Rows: rows, TotalCount: 73 });
    expect((cut.nativeElement as HTMLElement).textContent).toContain('Showing 2 of 73.');
    const all = await render({ Rows: rows, TotalCount: 2 });
    expect((all.nativeElement as HTMLElement).textContent).not.toContain('Showing');
  });

  it('says what an empty list means, what went wrong with a read and offers to try again, and says it is reading', async () => {
    const empty = await render({ Rows: [], EmptyMessage: 'No open tasks in your spaces.' });
    expect((empty.nativeElement as HTMLElement).querySelector('[role="status"]')?.textContent).toContain('No open tasks in your spaces.');
    const failed = await render({ Rows: [], ErrorMessage: 'The list could not be read: the query is not approved.' });
    const retried = vi.fn();
    failed.componentInstance.RetryRequested.subscribe(retried);
    const failedHost = failed.nativeElement as HTMLElement;
    expect(failedHost.querySelector('[role="alert"]')?.textContent).toContain('the query is not approved');
    failedHost.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    expect(retried).toHaveBeenCalledTimes(1);
    const loading = await render({ Rows: rows, IsLoading: true });
    const loadingHost = loading.nativeElement as HTMLElement;
    expect(loadingHost.textContent).toContain('Reading');
    expect(loadingHost.querySelector('.hl-row')).toBeNull();
  });

  it('closes from its own button', async () => {
    const fixture = await render({ Rows: rows });
    const closed = vi.fn();
    fixture.componentInstance.CloseRequested.subscribe(closed);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Close this list"]')!.click();
    expect(closed).toHaveBeenCalledTimes(1);
  });
});

describe("The Overview's contributed cards, rendered", () => {
  class SharedCardStub {}
  declareComponent(SharedCardStub, { selector: 'stub-shared-card', template: '<div class="stub-card" data-side="shared">Shared card</div>' });
  class TeamCardStub {}
  declareComponent(TeamCardStub, { selector: 'stub-team-card', template: '<div class="stub-card" data-side="team">Team card</div>' });
  class NoSideCardStub {}
  declareComponent(NoSideCardStub, { selector: 'stub-no-side-card', template: '<div class="stub-card" data-side="none">No side</div>' });

  const render = async (canSeeTeamSide: boolean) => {
    const fixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    fixture.componentRef.setInput('CanSeeTeamSide', canSeeTeamSide);
    fixture.componentRef.setInput('ContributedCards', [
      { key: 'shared', title: 'Shared', side: 'Shared', component: SharedCardStub },
      { key: 'team', title: 'Team', side: 'Team', component: TeamCardStub },
      { key: 'no-side', title: 'No side', component: NoSideCardStub },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.stub-card')).map((el) => el.getAttribute('data-side'));
  };

  it('draws the Shared card and no Team card for a viewer who cannot see the Team band, and every card for one who can', async () => {
    expect(await render(false)).toEqual(['shared']);
    expect(await render(true)).toEqual(['shared', 'team', 'none']);
  });

  it('places contributed cards into hero (full-width above .ov-grid), main (left column), and rail (right column default) slots while enforcing CanSeeTeamSide', async () => {
    class HeroStub {}
    declareComponent(HeroStub, { selector: 'stub-hero-card', template: '<div class="slot-card" data-slot="hero">Hero</div>' });
    class MainStub {}
    declareComponent(MainStub, { selector: 'stub-main-card', template: '<div class="slot-card" data-slot="main">Main</div>' });
    class RailStubCard {}
    declareComponent(RailStubCard, { selector: 'stub-rail-card', template: '<div class="slot-card" data-slot="rail">Rail</div>' });
    class DefaultSlotStub {}
    declareComponent(DefaultSlotStub, { selector: 'stub-default-card', template: '<div class="slot-card" data-slot="default">Default</div>' });
    class TeamHeroStub {}
    declareComponent(TeamHeroStub, { selector: 'stub-team-hero-card', template: '<div class="slot-card" data-slot="team-hero">Team Hero</div>' });

    const cards = [
      { key: 'hero', title: 'Hero', side: 'Shared' as const, placement: 'hero' as const, component: HeroStub },
      { key: 'team-hero', title: 'Team Hero', side: 'Team' as const, placement: 'hero' as const, component: TeamHeroStub },
      { key: 'main', title: 'Main', side: 'Shared' as const, placement: 'main' as const, component: MainStub },
      { key: 'rail', title: 'Rail', side: 'Shared' as const, placement: 'rail' as const, component: RailStubCard },
      { key: 'default', title: 'Default', side: 'Shared' as const, component: DefaultSlotStub },
    ];

    const staffFixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    staffFixture.componentRef.setInput('CanSeeTeamSide', true);
    staffFixture.componentRef.setInput('ContributedCards', cards);
    staffFixture.detectChanges();
    await staffFixture.whenStable();

    const staffEl = staffFixture.nativeElement as HTMLElement;
    const heroSlot = staffEl.querySelector('[data-testid="overview-hero-slot"]')!;
    const grid = staffEl.querySelector('.ov-grid')!;
    const cols = grid.querySelectorAll(':scope > .col');
    expect(heroSlot).not.toBeNull();
    // Hero sits above .ov-grid (not inside .ov-grid)
    expect(grid.contains(heroSlot)).toBe(false);
    expect(Array.from(heroSlot.querySelectorAll('.slot-card')).map((n) => n.getAttribute('data-slot'))).toEqual(['hero', 'team-hero']);
    // Main sits in the wide first column
    const mainSlot = cols[0].querySelector('[data-testid="overview-main-slot"]')!;
    expect(Array.from(mainSlot.querySelectorAll('.slot-card')).map((n) => n.getAttribute('data-slot'))).toEqual(['main']);
    // Rail + omitted placement sit in the right column
    const railSlot = cols[1].querySelector('[data-testid="overview-rail-slot"]')!;
    expect(Array.from(railSlot.querySelectorAll('.slot-card')).map((n) => n.getAttribute('data-slot'))).toEqual(['rail', 'default']);
    staffFixture.destroy();

    // Outside viewer: Team-side hero card is filtered out across slots
    const outsideFixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    outsideFixture.componentRef.setInput('CanSeeTeamSide', false);
    outsideFixture.componentRef.setInput('ContributedCards', cards);
    outsideFixture.detectChanges();
    await outsideFixture.whenStable();
    const outsideHero = (outsideFixture.nativeElement as HTMLElement).querySelector('[data-testid="overview-hero-slot"]')!;
    expect(Array.from(outsideHero.querySelectorAll('.slot-card')).map((n) => n.getAttribute('data-slot'))).toEqual(['hero']);
  });
});

describe("a person's photo, rendered", () => {
  const photo = 'https://example.test/ada.jpg';

  it("draws the photo on the Overview's Discussion card for a sender who has one, and initials for one who has not", async () => {
    const fixture = TestBed.createComponent(CollabSpaceOverviewComponent);
    fixture.componentRef.setInput('ShowChatLink', true);
    fixture.componentRef.setInput('RoomMessages', [
      { id: '1', senderName: 'Ada Lovelace', senderInitials: 'AL', senderAvatarUrl: photo, timestamp: 'now', text: 'First' },
      { id: '2', senderName: 'Sam Reed', senderInitials: 'SR', timestamp: 'now', text: 'Second' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    const avatars = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.room-card .mm mjc-avatar .av'));
    expect(avatars.length).toBe(2);
    expect(avatars[0].querySelector<HTMLImageElement>('img.av-img')?.getAttribute('src')).toBe(photo);
    expect(avatars[1].querySelector('img')).toBeNull();
    expect(avatars[1].textContent?.trim()).toBe('SR');
  });
});

describe('the conversation of a space, read-only', () => {
  const render = async (inputs: Record<string, unknown>) => {
    // A test may render twice: each render starts from a fresh test module
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    fixture.componentRef.setInput('ConversationId', 'c1');
    fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Ada' } as unknown as UserInfo);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it("says why it can be read and not posted in, with the host's reason in the read-only bar", async () => {
    const note = 'You can read this conversation, but you have no seat that lets you post.';
    const host = await render({ IsReadOnly: true, ConversationId: null, ReadOnlyNote: note });
    expect(host.querySelector('.readonly-bar')?.textContent).toContain(note);
  });

  it("hands MJ's chat area ReadOnly and the reason, instead of hiding its composer from outside", async () => {
    const note = 'This space is closed. Conversations are read-only.';
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    fixture.componentRef.setInput('ConversationId', 'c1');
    fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Ada' } as unknown as UserInfo);
    fixture.componentRef.setInput('IsReadOnly', true);
    fixture.componentRef.setInput('ReadOnlyNote', note);
    fixture.detectChanges();
    await fixture.whenStable();
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(ChatAreaStub);
    expect(area.ReadOnly).toBe(true);
    expect(area.ReadOnlyMessage).toBe(note);
    // No style reaches into MJ's markup through the piercing combinator: the composer is MJ's to hide
    const styles = (CollabSpaceChatComponent as unknown as { ɵcmp: { styles: string[] } }).ɵcmp.styles.join('\n');
    expect(styles).not.toMatch(/::\S*deep\b/);
    expect(styles).not.toContain('message-input-container');
  });

  it('shows neither composer nor read-only note while the seat is not yet known: a quiet wait, and no chat area', async () => {
    const host = await render({ IsPending: true, IsReadOnly: false, ConversationId: 'c1' });
    expect(host.querySelector('mj-conversation-chat-area')).toBeNull();
    expect(host.querySelector('.readonly-bar')).toBeNull();
    expect(host.querySelector('[data-testid="chat-empty"]')).toBeNull();
    expect(host.querySelector('[role="status"] mj-loading')).not.toBeNull();
  });

  it('shows no read-only bar while it can be posted in, and says the space is closed unless told otherwise', async () => {
    expect((await render({ ConversationId: null })).querySelector('.readonly-bar')).toBeNull();
    expect((await render({ IsReadOnly: true, ConversationId: null })).querySelector('.readonly-bar')?.textContent).toContain('This space is closed.');
  });

  it("leaves the reply's name to MJ's chat area, so the agent that answered is the one named", async () => {
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    fixture.componentRef.setInput('ConversationId', 'c1');
    fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Ada' } as unknown as UserInfo);
    fixture.detectChanges();
    await fixture.whenStable();
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area');
    expect(area.injector.get(ChatAreaStub).assistantDisplayName).toBeNull();
  });

  it("starts MJ's status-push subscription, which the chat area does not start itself: without it a reply stays at Starting", async () => {
    streamingStub.initialize.mockClear();
    await render({});
    expect(streamingStub.initialize).toHaveBeenCalledTimes(1);
  });

  it('renders the linked workstream pill in the header and binds BeforeAgentTurn / AfterAgentTurn typed outputs for the agentPresence indicator', async () => {
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    fixture.componentRef.setInput('ConversationId', 'c1');
    fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Ada' } as unknown as UserInfo);
    fixture.componentRef.setInput('LinkedWorkstreamItem', { kind: 'task', id: 'task-1', title: 'Audit Charter Review', status: 'InProgress' });
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(ChatAreaStub);

    // Emit typed BeforeAgentTurn from chat area
    area.BeforeAgentTurn.emit({
      AgentId: 'agent-1',
      AgentName: 'Sage',
      Route: 'ThreadReply',
      ConversationId: 'c1',
      UserMessageId: 'm1',
      ParentMessageId: 'm0',
      MessageText: 'Follow up',
      Cancel: false,
    });
    fixture.componentInstance.activeAgentStatusText = 'Drafting audit summary…';
    fixture.detectChanges();
    expect(area.ShowAgentCharacter).toBe(true);

    const pill = host.querySelector('[data-testid="linked-workstream-pill"]');
    expect(pill?.textContent).toContain('About: Audit Charter Review');

    // Indicator renders in agentPresence (not inside the header slot)
    expect(host.querySelector('.space-chat-header-slot [data-testid="agent-working-progress-bar"]')).toBeNull();
    const progress = host.querySelector('[data-testid="agent-working-progress-bar"]');
    expect(progress?.textContent).toContain('Sage is answering');
    expect(progress?.textContent).toContain('Replying in the thread');
    expect(progress?.textContent).toContain('Drafting audit summary…');

    // Emitting AfterAgentTurn resets ShowAgentCharacter and clears activeAgentRoute to null so it never sticks across turns
    area.AfterAgentTurn.emit({
      AgentId: 'agent-1',
      AgentName: 'Sage',
      Route: 'ThreadReply',
      ConversationId: 'c1',
      UserMessageId: 'm1',
      AgentMessage: null,
      Success: true,
    });
    fixture.detectChanges();
    expect(area.ShowAgentCharacter).toBe(false);
    expect(fixture.componentInstance.activeAgentRoute).toBeNull();
    expect(host.querySelector('[data-testid="agent-working-progress-bar"]')).toBeNull();

    // A null route shows no route badge label
    fixture.componentInstance.onAgentTurnStarted({ agentName: 'Sage', route: null });
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="agent-working-progress-bar"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="agent-route-badge"]')).toBeNull();
  });

  it('formats AgentTurnRoute values in plain words and hides obvious or null routes', () => {
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    const comp = fixture.componentInstance;
    comp.activeAgentName = 'Sage';

    const cases: Array<[AgentTurnRoute | null, string]> = [
      ['ThreadReply', 'Replying in the thread'],
      ['DecisionRouted', 'Following up'],
      ['Continuity', 'Following up'],
      ['Redirect', 'Handed to Sage'],
      ['Mention', ''],
      ['ConversationDefault', ''],
      ['HostDefault', ''],
      ['ConversationManager', ''],
      [null, ''],
    ];
    for (const [route, expected] of cases) {
      expect(comp.formatRouteBadge(route)).toBe(expected);
    }
  });

  it('opens a thread of three on its toggle, marks the agent reply as Assistant, and rings an outside speaker for staff only', async () => {
    const rootMsg = { ID: 'msg-root', ParentID: null, UserID: 'u1', User: 'Colin Brockman', Message: 'Root question about Q3 variances', __mj_CreatedAt: new Date() };
    const memberReply = { ID: 'msg-r0', ParentID: 'msg-root', UserID: 'u1', User: 'Colin Brockman', Role: 'User', Message: 'Adding context in thread', __mj_CreatedAt: new Date() };
    const outsideReply = { ID: 'msg-r1', ParentID: 'msg-root', UserID: 'u-ext', User: 'Priya Nair', Role: 'User', Message: 'External client perspective on Q3', __mj_CreatedAt: new Date() };
    const aiReply = { ID: 'msg-r2', ParentID: 'msg-r1', UserID: null, User: 'Sage', Role: 'AI', Message: 'Here is the variance breakdown.', __mj_CreatedAt: new Date() };
    const members = [
      { id: 'm1', userId: 'u1', name: 'Colin Brockman', email: 'colin@acme.com', initials: 'CB', roleName: 'Lead', roleCode: 'Lead', band: 'Team', status: 'Active' },
      { id: 'm2', userId: 'u-ext', name: 'Priya Nair', email: 'priya@partner.org', initials: 'PN', roleName: 'Client', roleCode: 'Client', band: 'Shared', status: 'Active' },
    ];
    const open = async (isStaff: boolean): Promise<HTMLElement> => {
      TestBed.resetTestingModule();
      provideStreamingStub();
      TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
      const fixture = TestBed.createComponent(CollabSpaceChatComponent);
      fixture.componentRef.setInput('ConversationId', 'c1');
      fixture.componentRef.setInput('DefaultAgentName', 'Sage');
      fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Colin Brockman', Email: 'colin@acme.com' } as unknown as UserInfo);
      fixture.componentRef.setInput('IsStaff', isStaff);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(ChatAreaStub).DisplayMessages = [rootMsg];
      fixture.componentRef.setInput('SpaceMembers', members);
      fixture.componentRef.setInput('ThreadMessages', [rootMsg, memberReply, outsideReply, aiReply]);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      // More than two replies: the thread starts closed, and its toggle opens it
      const toggle = host.querySelector<HTMLButtonElement>('[data-message-id="msg-root"] [data-testid="message-thread-replies"]')!;
      expect(toggle.textContent).toContain('3 replies · Show');
      expect(host.querySelector('[data-testid="message-thread-drawer"]')).toBeNull();
      toggle.click();
      fixture.detectChanges();
      return host.querySelector<HTMLElement>('[data-testid="message-thread-drawer"]')!;
    };

    const staffDrawer = await open(true);
    expect(staffDrawer.querySelector('[data-message-id="msg-r0"] .av')?.classList.contains('ext')).toBe(false);
    expect(staffDrawer.querySelector('[data-message-id="msg-r1"] .av')?.classList.contains('ext')).toBe(true);
    expect(staffDrawer.querySelector('[data-message-id="msg-r2"] .ai-av')).not.toBeNull();
    const marks = staffDrawer.querySelectorAll('[data-testid="thread-reply-assistant-mark"]');
    expect(marks.length).toBe(1);
    expect(marks[0].closest('[data-message-id]')?.getAttribute('data-message-id')).toBe('msg-r2');
    expect(staffDrawer.textContent).not.toContain('Participant');

    // A client is not shown who is outside the staff organization
    const clientDrawer = await open(false);
    expect(clientDrawer.querySelector('[data-message-id="msg-r1"] .av')?.classList.contains('ext')).toBe(false);
  });
});

describe('the explicit ask and thread replies, rendered', () => {
  it('shows an agent\'s record link in a thread reply as an open link, icon-only when the link carries no name, as MJ\'s chat does', async () => {
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    const taskLink = '@{"_mode":"mention","type":"record","entityName":"MJ_BizApps_Tasks: Tasks","ID":"task-9"}';
    const namedLink = '@{"_mode":"mention","type":"record","name":"Kickoff notes","entityName":"MJ: Files","ID":"file-3"}';
    const rootMsg = { ID: 'msg-root', ParentID: null, UserID: 'u1', User: 'Colin Brockman', Message: 'Where is the SOW task?', __mj_CreatedAt: new Date() };
    const personReply = { ID: 'msg-r0', ParentID: 'msg-root', UserID: 'u1', User: 'Colin Brockman', Role: 'User', Message: 'Sage, can you link it?', __mj_CreatedAt: new Date() };
    const aiReply = { ID: 'msg-r1', ParentID: 'msg-r0', UserID: null, User: 'Sage', Role: 'AI', Message: `The SOW 2026 Extension ${taskLink} task is due Friday. See ${namedLink}.`, __mj_CreatedAt: new Date() };
    fixture.componentRef.setInput('ConversationId', 'c1');
    fixture.componentRef.setInput('CurrentUser', { ID: 'u1', Name: 'Colin Brockman', Email: 'colin@acme.com' } as unknown as UserInfo);
    fixture.detectChanges();
    await fixture.whenStable();
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(ChatAreaStub);
    area.DisplayMessages = [rootMsg];
    fixture.componentRef.setInput('ThreadMessages', [rootMsg, personReply, aiReply]);
    fixture.detectChanges();
    const opened: unknown[] = [];
    fixture.componentInstance.RecordLinkOpenRequested.subscribe((link) => opened.push(link));
    // A thread of two replies is open without a click
    const body = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="message-thread-drawer"] [data-message-id="msg-r1"]')!;
    expect(body.textContent).not.toContain('@mention');
    const links = body.querySelectorAll<HTMLButtonElement>('[data-testid="thread-record-link"]');
    expect(links.length).toBe(2);
    expect(links[0].textContent?.trim()).toBe('');
    expect(links[0].getAttribute('aria-label')).toBe('Open MJ_BizApps_Tasks: Tasks');
    expect(links[1].textContent?.trim()).toBe('Kickoff notes');
    links[0].click();
    expect(opened).toEqual([{ entityName: 'MJ_BizApps_Tasks: Tasks', keys: { ID: 'task-9' } }]);
    expect(fixture.componentInstance.getFormattedMessageBody(aiReply)).toBe('The SOW 2026 Extension task is due Friday. See Kickoff notes.');
  });

  it('reads record links as MJ\'s ConversationUtility does: composite and lowercase keys, braces in a name, double braces, an empty _mode, and the in-progress placeholder', () => {
    const chat = new CollabSpaceChatComponent();
    const parts = (message: string, status?: string) => chat.getMessageParts({ ID: 'm', Message: message, Status: status });

    const composite = parts('Line @{"_mode":"mention","type":"record","entityName":"Order Lines","OrderID":"ord-1","LineNumber":4} ships.');
    expect(composite.map((p) => p.text)).toEqual(['Line ', '', ' ships.']);
    expect(composite[1].record).toEqual({ entityName: 'Order Lines', keys: { OrderID: 'ord-1', LineNumber: 4 } });

    const lowercase = parts('@{"_mode":"mention","type":"record","entityName":"MJ: Files","id":"f1"}');
    expect(lowercase[0].record).toEqual({ entityName: 'MJ: Files', keys: { ID: 'f1' } });

    const braces = parts('See @{"_mode":"mention","type":"record","name":"Plan {v2}","entityName":"MJ: Files","ID":"f2"} now.');
    expect(braces.map((p) => p.text)).toEqual(['See ', 'Plan {v2}', ' now.']);
    expect(braces[1].record?.keys).toEqual({ ID: 'f2' });

    const doubleBraces = parts('@{{"_mode":"","type":"record","entityName":"MJ: Files","keys":{"id":"f3"}}}');
    expect(doubleBraces[0].record).toEqual({ entityName: 'MJ: Files', keys: { id: 'f3' } });

    expect(parts('', 'In-Progress')).toEqual([{ text: 'Answering…' }]);
    expect(chat.getFormattedMessageBody({ ID: 'm', Message: 'Hi @{"_mode":"mention","type":"agent","id":"a1","name":"Sage"}' })).toBe('Hi @Sage');
  });

  it('executes a Route: Redirect agent turn when clicking "Ask <Agent> to answer?", with the person\'s message and the default agent (F7, R5-B1)', async () => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    const userMsg = { ID: 'msg-1', Role: 'User', UserID: 'user-ada', User: 'Ada Lovelace', Message: 'Can someone check Q3 variance?' };
    const aiMsg = { ID: 'msg-2', ParentID: 'msg-1', Role: 'AI', AgentID: 'agent-sage', Agent: 'Sage', UserID: '00000000-0000-0000-0000-000000000000', User: 'System', Message: 'Variance is +4.2%.' };
    fixture.componentRef.setInput('ConversationId', 'conv-1');
    fixture.componentRef.setInput('ConversationName', 'General');
    fixture.componentRef.setInput('SpaceId', 'space-1');
    fixture.componentRef.setInput('DefaultAgentId', 'agent-sage');
    fixture.componentRef.setInput('DefaultAgentName', 'Sage');
    fixture.componentRef.setInput('CurrentUser', { ID: 'user-colin', Name: 'Colin Brockman', Email: 'colin@example.com' } as unknown as UserInfo);
    const turnCalls: unknown[] = [];
    fixture.componentRef.setInput('AgentTurnHandler', async (req: unknown) => {
      turnCalls.push(req);
      return { Success: true, ReplyDetailIds: ['reply-100'] };
    });
    fixture.detectChanges();
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(ChatAreaStub);
    area.DisplayMessages = [userMsg, aiMsg];
    fixture.componentRef.setInput('ThreadMessages', [userMsg, aiMsg]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="ask-agent-go-confirm"]')).toBeNull();

    // Trigger a reply to Ada without @mentioning an agent -> prompt appears
    fixture.componentInstance.onUserMessageSent(
      { ID: 'msg-3', ParentID: 'msg-1', Role: 'User', UserID: 'user-colin', Message: 'Let us ask Sage on this.' },
      fixture.componentInstance.ThreadMessages[0],
    );
    vi.advanceTimersByTime(150);
    fixture.detectChanges();

    const askBtn = host.querySelector<HTMLButtonElement>('[data-testid="ask-agent-go-confirm"]')!;
    expect(askBtn).not.toBeNull();
    expect(askBtn.textContent).toContain('Ask Sage');
    askBtn.click();
    await Promise.resolve();
    fixture.detectChanges();

    expect(turnCalls).toEqual([
      {
        ConversationId: 'conv-1',
        BranchID: null,
        UserMessageId: 'msg-3',
        MessageText: 'Let us ask Sage on this.',
        AgentId: 'agent-sage',
        AgentName: 'Sage',
        Route: 'Redirect',
        ApplicationId: null,
        AppContext: null,
        AgentHistoryFrom: null,
        ConfigurationPresetId: null,
        RequestedSkillIDs: [],
        PlanMode: false,
        TargetArtifactVersionId: null,
      },
    ]);
    vi.useRealTimers();
  });
  it('names who a nested reply answers, with the full text on hover, and gives an agent reply the Assistant mark (R5-S2)', () => {
    TestBed.resetTestingModule();
    provideStreamingStub();
    TestBed.overrideComponent(CollabSpaceChatComponent, { set: { imports: chatTestImports } });
    const fixture = TestBed.createComponent(CollabSpaceChatComponent);
    const msg1 = { ID: 'msg-1', Role: 'User', UserID: 'user-colin', User: 'Colin Brockman', Message: 'Can someone verify the Q3 variance schedule on page 4?' };
    const msg2 = { ID: 'msg-2', ParentID: 'msg-1', Role: 'AI', AgentID: 'agent-sage', Agent: 'Sage', Message: 'I verified page 4 — the variance is +4.2%.' };
    const msg3 = { ID: 'msg-3', ParentID: 'msg-1', Role: 'User', UserID: 'user-ada', User: 'Ada Lovelace', Message: 'Thanks Colin, checking the September journal entry now.' };
    const msg4 = { ID: 'msg-4', ParentID: 'msg-3', Role: 'AI', AgentID: 'agent-sage', Agent: 'Sage', Message: 'Journal entry #418 matches the September adjustment.' };
    fixture.componentRef.setInput('ConversationId', 'conv-r6');
    fixture.componentRef.setInput('DefaultAgentId', 'agent-sage');
    fixture.componentRef.setInput('DefaultAgentName', 'Sage');
    fixture.componentRef.setInput('CurrentUser', { ID: 'user-colin', Name: 'Colin Brockman', Email: 'colin@example.com' } as unknown as UserInfo);
    fixture.detectChanges();
    const area = fixture.debugElement.query((node) => node.name === 'mj-conversation-chat-area').injector.get(ChatAreaStub);
    area.DisplayMessages = [msg1];
    fixture.componentRef.setInput('ThreadMessages', [msg1, msg2, msg3, msg4]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    // The agent's answer to the first message sits in the main flow; the two replies under it are open without a click
    const drawer = host.querySelector<HTMLElement>('[data-testid="message-thread-drawer"]')!;
    expect(drawer.querySelector('[data-message-id="msg-2"]')).toBeNull();
    // A reply straight to the thread's first message carries no cue; one to a reply names it
    expect(drawer.querySelector('[data-message-id="msg-3"] [data-testid="thread-reply-target"]')).toBeNull();
    const cue = drawer.querySelector<HTMLElement>('[data-message-id="msg-4"] [data-testid="thread-reply-target"]')!;
    expect(cue.textContent).toContain('replying to Ada Lovelace');
    expect(cue.getAttribute('title')).toBe('Thanks Colin, checking the September journal entry now.');
    expect(drawer.querySelectorAll('[data-testid="thread-reply-assistant-mark"]').length).toBe(1);
    expect(drawer.querySelector('[data-message-id="msg-4"] .ai-av')).not.toBeNull();
  });
});

describe('SpaceMeetingsTabComponent, rendered', () => {
  // The toolbar's Schedule meeting button, Start chat and Open form are gone from the design; the host's strip opens the dialog.
  it('offers only Team only to staff whose role may not post Shared, starts the draft Private, and schedules it Private', async () => {
    const fixture = TestBed.createComponent(SpaceMeetingsTabComponent);
    fixture.componentRef.setInput('SpaceId', 'space-audit');
    fixture.componentRef.setInput('SpaceName', 'Audit Committee');
    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.componentRef.setInput('AllowedBands', ['Team']);
    fixture.componentRef.setInput('DefaultBand', 'Shared');
    fixture.componentRef.setInput('Meetings', []);
    fixture.detectChanges();
    const created = vi.fn();
    fixture.componentInstance.CreateMeetingRequested.subscribe(created);
    fixture.componentInstance.openScheduleDialog();
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const who = host.querySelector<HTMLSelectElement>('[data-testid="schedule-meeting-who"]')!;
    expect(Array.from(who.options).map((o) => o.text)).toEqual(['Team only']);
    expect(fixture.componentInstance.Draft.Visibility).toBe('Private');

    fixture.componentInstance.Draft.Name = 'Q4 Follow-up';
    fixture.componentInstance.Draft.StartsAt = '2026-12-12T10:00';
    fixture.componentInstance.Draft.EndsAt = '2026-12-12T11:00';
    fixture.componentInstance.Draft.TimeZone = 'America/Chicago';
    host.querySelector('dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(created).toHaveBeenCalledTimes(1);
    expect(created.mock.calls[0][0]).toMatchObject({ Name: 'Q4 Follow-up', Visibility: 'Private', Audience: 'staff' });
  });
});

// The tests below replace class-level tests in widgets.test.ts: these components now inject services, so they are rendered.

describe('the file drawer opens an uploaded file, rendered', () => {
  it('emits OpenFileRequested with the file id from Open, and not while the file is opening', async () => {
    const fixture = TestBed.createComponent(CollabItemPreviewComponent);
    fixture.componentRef.setInput('Title', 'Signed letter.pdf');
    fixture.componentRef.setInput('FileId', 'file-abc-123');
    fixture.detectChanges();
    await fixture.whenStable();
    const opened: string[] = [];
    fixture.componentInstance.OpenFileRequested.subscribe((id) => opened.push(id));
    const open = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="preview-open"]')!;
    open.click();
    expect(opened).toEqual(['file-abc-123']);

    fixture.componentRef.setInput('IsOpeningFile', true);
    fixture.detectChanges();
    expect(open.disabled).toBe(true);
    expect(open.textContent?.trim()).toBe('Opening...');
    open.click();
    expect(opened).toEqual(['file-abc-123']);
  });
});

describe('the share check applies each flagged phrase once, rendered', () => {
  it('starts a dismissed phrase unticked, applies only a ticked phrase still flagged, and passes the notify choice on', async () => {
    const findings: FindingModel[] = [
      { id: 'f1', quotation: 'As the Dayton plant manager told us, tool is bad.', originalPhrase: 'As the Dayton plant manager told us', suggestedPhrase: 'as one plant leader told us', status: 'Flagged' },
      { id: 'f2', quotation: 'Jim in Finance described it.', originalPhrase: 'Jim in Finance', suggestedPhrase: 'a finance team member', status: 'Applied' },
      { id: 'f3', quotation: 'Per the CFO memo.', originalPhrase: 'Per the CFO memo', suggestedPhrase: 'Per an internal memo', status: 'Dismissed' },
    ];
    const fixture = TestBed.createComponent(CollabShareCheckComponent);
    fixture.componentRef.setInput('ItemName', 'Interview synthesis.docx');
    fixture.componentRef.setInput('ClientOrgName', 'Northwind');
    fixture.componentRef.setInput('Findings', findings);
    fixture.componentRef.setInput('NotifyRecipients', false);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('input[data-fix]')).map((box) => box.checked)).toEqual([true, true, false]);

    const applied: string[] = [];
    let shared: { applyFixes: boolean; notify: boolean } | null = null;
    fixture.componentInstance.ApplyFixRequested.subscribe((fix) => applied.push(fix.id));
    fixture.componentInstance.ShareRequested.subscribe((result) => (shared = result));
    host.querySelector('dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(applied).toEqual(['f1']);
    expect(shared).toEqual({ applyFixes: true, notify: false });
  });
});

describe('the upload dialog keeps its promises, rendered', () => {
  const staff = { SpaceName: 'Discovery', ClientOrgName: 'Northwind', TeamOrgName: 'Meridian', AllowedBands: ['Shared', 'Team'], StartBand: 'Team' };
  const mount = (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(CollabUploadDialogComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    const payloads: CollabUploadSubmitPayload[] = [];
    fixture.componentInstance.SubmitRequested.subscribe((payload) => payloads.push(payload));
    return { fixture, host: fixture.nativeElement as HTMLElement, payloads };
  };
  const pick = (host: HTMLElement, name: string): void => {
    const input = host.querySelector<HTMLInputElement>('#up-file')!;
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array(2048)], name, { type: 'application/pdf' })], configurable: true });
    input.dispatchEvent(new Event('change'));
  };
  const submit = (host: HTMLElement): void => {
    host.querySelector('dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  };

  it('offers a seat that may keep material on Team only no Shared choice, and uploads to Team', () => {
    const { fixture, host, payloads } = mount({ ...staff, AllowedBands: ['Team'], StartBand: 'Team' });
    expect(host.querySelector('[data-testid="upload-band-choice"]')).toBeNull();
    expect(host.querySelector('input[name="up-b"][value="Shared"]')).toBeNull();
    pick(host, 'Rate card.pdf');
    fixture.detectChanges();
    submit(host);
    expect(payloads.map((p) => p.band)).toEqual(['Team']);
  });

  it("selects no band when the seat wasn't resolved, and sends none, so the server applies the type's default", () => {
    const { fixture, host, payloads } = mount({ ...staff, StartBand: null });
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('input[name="up-b"]')).map((radio) => radio.checked)).toEqual([false, false]);
    pick(host, 'Rate card.pdf');
    fixture.detectChanges();
    submit(host);
    expect(payloads.map((p) => p.band)).toEqual([null]);
  });

  it('stores the file under the name typed, with its own extension', () => {
    const { fixture, host, payloads } = mount(staff);
    pick(host, 'scan0042.pdf');
    fixture.detectChanges();
    const title = host.querySelector<HTMLInputElement>('#up-t')!;
    title.value = 'Signed engagement letter';
    title.dispatchEvent(new Event('input'));
    submit(host);
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toMatchObject({ fileName: 'Signed engagement letter.pdf', title: 'Signed engagement letter', band: 'Team' });
  });

  it('tells the owner when Cancel is clicked', () => {
    const { fixture, host } = mount(staff);
    const cancelled = vi.fn();
    fixture.componentInstance.CancelRequested.subscribe(cancelled);
    host.querySelector<HTMLButtonElement>('.dlg-foot [data-act="dlg-close"]')!.click();
    expect(cancelled).toHaveBeenCalledTimes(1);
  });

  it('refuses to close while it is saving: Cancel is off, and Escape does not ask to cancel', () => {
    const { fixture, host } = mount({ ...staff, IsSubmitting: true });
    const cancelled = vi.fn();
    fixture.componentInstance.CancelRequested.subscribe(cancelled);
    expect(host.querySelector<HTMLButtonElement>('.dlg-foot [data-act="dlg-close"]')!.disabled).toBe(true);
    escape(host);
    expect(cancelled).not.toHaveBeenCalled();
  });
});

describe('the People tab acts on the right seat, rendered', () => {
  const ada: SpaceMemberModel = { id: 'm1', userId: 'u1', name: 'Ada Lovelace', email: 'ada@example.com', initials: 'AL', roleName: 'Owner', roleCode: 'owner', band: 'Team', status: 'Active' };
  const bea: SpaceMemberModel = { id: 'm2', userId: 'u2', name: 'Bea Client', email: 'bea@client.com', initials: 'BC', roleName: 'Outside member', roleCode: 'client-member', band: 'Shared', status: 'Active', canChangeRole: true, canRemove: true };
  const pat: SpaceMemberModel = { id: 'm3', userId: 'u3', name: 'Pat Invited', email: 'pat@example.com', initials: 'PI', roleName: 'Member', roleCode: 'member', band: 'Team', status: 'Invited' };
  const sam: SpaceMemberModel = {
    id: 'inherited-1', userId: 'u4', name: 'Sam Reach', email: 'sam@example.com', initials: 'SR', roleName: 'Owner', roleCode: 'owner', band: 'Team', status: 'Active',
    inherited: true, source: 'Northwind',
    ownSeat: { id: 'own-1', status: 'Invited', roleName: 'Member', roleCode: 'member', canApprove: true, canRemove: true },
  };
  const render = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(CollabSpacePeopleComponent);
    for (const [name, value] of Object.entries({ Members: [ada, bea, pat, sam], SpaceName: 'Discovery', CanManageSeats: true, CanInvite: true, ...inputs })) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };
  const heading = (host: HTMLElement, testId: string): string => host.querySelector(`[data-testid="${testId}"] .sec-title`)?.textContent?.trim() ?? '';

  it("lists a person's own Invited seat on a space they reach through a parent as waiting for a seat, and approves or withdraws that seat", () => {
    const { fixture, host } = render();
    expect(heading(host, 'people-waiting-section')).toBe('Waiting for a seat (1)');
    expect(host.querySelector('[data-testid="pending-approval-own-1"]')).not.toBeNull();
    expect(heading(host, 'people-invited-section')).toBe('Invited (1)');
    const approved: SpaceMemberModel[] = [];
    const removed: SpaceMemberModel[] = [];
    fixture.componentInstance.ApproveMemberRequested.subscribe((m) => approved.push(m));
    fixture.componentInstance.RemoveMemberRequested.subscribe((m) => removed.push(m));
    host.querySelector<HTMLButtonElement>('[data-testid="approve-own-1"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="withdraw-own-1"]')!.click();
    expect(approved).toHaveLength(1);
    expect(approved[0]).toMatchObject({ id: 'own-1', status: 'Invited', roleCode: 'member' });
    expect(removed).toHaveLength(1);
    expect(removed[0]).toMatchObject({ id: 'own-1', status: 'Invited', roleCode: 'member' });
  });

  it('emits a role change only for a different role, and finds a person by name', () => {
    const { fixture, host } = render({ RoleOptions: [{ code: 'client-member', label: 'Outside member' }, { code: 'guest', label: 'Guest' }] });
    const changed: Array<{ member: SpaceMemberModel; roleCode: string }> = [];
    fixture.componentInstance.ChangeRoleRequested.subscribe((change) => changed.push(change));
    const role = host.querySelector<HTMLSelectElement>('[data-testid="member-role-m2"]')!;
    role.value = 'client-member';
    role.dispatchEvent(new Event('change'));
    expect(changed).toEqual([]);
    role.value = 'guest';
    role.dispatchEvent(new Event('change'));
    expect(changed).toEqual([{ member: bea, roleCode: 'guest' }]);

    const search = host.querySelector<HTMLInputElement>('#people-q')!;
    search.value = 'lovelace';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="member-row-m1"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="member-row-m2"]')).toBeNull();
  });
});

describe('the People invite, rendered', () => {
  const render = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(CollabSpacePeopleComponent);
    for (const [name, value] of Object.entries({ Members: [], SpaceName: 'Discovery', CanManageSeats: true, CanInvite: true, ...inputs })) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };
  const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

  it('starts on the highest role the seat may grant, and invites with it', async () => {
    const { fixture, host } = render({ RoleOptions: [{ code: 'client-member', label: 'Outside member' }, { code: 'guest', label: 'Guest' }] });
    await fixture.whenStable();
    expect(host.querySelector<HTMLSelectElement>('#inv-role')!.value).toBe('client-member');
    const invited: Array<{ email: string; role: string }> = [];
    fixture.componentInstance.InviteMemberRequested.subscribe((invite) => invited.push(invite));
    const email = host.querySelector<HTMLInputElement>('#inv-email')!;
    email.value = 'newperson@example.com';
    email.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('[data-testid="send-invite-btn"]')!.click();
    expect(invited).toEqual([{ email: 'newperson@example.com', role: 'client-member' }]);
  });

  it('keeps the email while the invite is with the server and after a refusal, forgets a dismissed refusal, and clears the email once it succeeds', async () => {
    const { fixture, host } = render();
    await fixture.whenStable();
    const dismissed = vi.fn();
    fixture.componentInstance.InviteOutcomeDismissed.subscribe(dismissed);
    const email = host.querySelector<HTMLInputElement>('#inv-email')!;
    email.value = 'newperson@example.com';
    email.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('[data-testid="send-invite-btn"]')!.click();
    expect(fixture.componentInstance.inviteEmail).toBe('newperson@example.com');

    fixture.componentRef.setInput('InviteOutcome', { ok: false, message: 'Invite refused: this role cannot invite.' });
    fixture.detectChanges();
    expect(fixture.componentInstance.inviteEmail).toBe('newperson@example.com');
    const refusal = host.querySelector('[data-testid="invite-outcome-error"]')!;
    expect(refusal.textContent).toContain('Invite refused: this role cannot invite.');
    refusal.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="invite-outcome-error"]')).toBeNull();
    expect(dismissed).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('InviteOutcome', { ok: true, message: 'They are seated as Invited.' });
    fixture.detectChanges();
    await flush();
    expect(fixture.componentInstance.inviteEmail).toBe('');
  });

  it('shows the sign-in link with Copy when the host has no email channel, says Copied, and resets when the link changes', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { fixture, host } = render({ Clipboard: { writeText }, RedemptionUrl: 'https://host.example/redeem?t=abc', InviteOutcome: { ok: true, message: 'Sign-in link created.' } });
    await fixture.whenStable();
    const banner = host.querySelector('[data-testid="invite-outcome-banner"]')!;
    expect(banner.textContent).toContain('Sign-in link created.');
    expect(banner.querySelector<HTMLInputElement>('input[readonly]')!.value).toBe('https://host.example/redeem?t=abc');
    const copy = () => host.querySelector<HTMLButtonElement>('[data-testid="copy-link-btn"]')!;
    copy().click();
    await flush();
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledWith('https://host.example/redeem?t=abc');
    expect(copy().textContent?.trim()).toBe('Copied');
    fixture.componentRef.setInput('RedemptionUrl', 'https://host.example/redeem?t=def');
    fixture.detectChanges();
    expect(copy().textContent?.trim()).toBe('Copy link');
  });

  it('says it could not copy when the clipboard refuses, or there is none', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      for (const clipboard of [{ writeText: vi.fn().mockRejectedValue(new Error('denied')) }, null]) {
        TestBed.resetTestingModule();
        const { fixture, host } = render({ Clipboard: clipboard, RedemptionUrl: 'https://host.example/redeem?t=abc', InviteOutcome: { ok: true, message: 'Sign-in link created.' } });
        await fixture.whenStable();
        host.querySelector<HTMLButtonElement>('[data-testid="copy-link-btn"]')!.click();
        await flush();
        fixture.detectChanges();
        expect(host.querySelector('[data-testid="invite-outcome-banner"] [role="alert"]')?.textContent).toContain("Couldn't copy the link.");
        expect(host.querySelector('[data-testid="copy-link-btn"]')?.textContent?.trim()).toBe('Copy link');
      }
    } finally {
      quiet.mockRestore();
    }
  });
});

// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabNotificationsBellPopoverComponent,
  type CollabBellItemSelection,
  type CollabBellNotificationItem,
} from '../notifications-bell-popover.component.ts';
import {
  CollabUserProfileComponent,
  type CollabCalendarPrefsChangeEvent,
  type CollabSpaceNotifyToggleEvent,
  type CollabUserProfileState,
} from '../user-profile.component.ts';
import {
  CollabMjDocsEditorComponent,
  parseMjDocInlineSegments,
  type CollabMjDocModel,
  type CollabMjDocSaveEvent,
} from '../mj-docs-editor.component.ts';
import {
  CollabSpaceSwitcherPopoverComponent,
  type CollabSpaceSwitcherItem,
} from '../space-switcher-popover.component.ts';
import {
  CollabQuickJumpDialogComponent,
  type CollabQuickJumpResult,
} from '../quick-jump-dialog.component.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

describe('CollabNotificationsBellPopoverComponent', () => {
  function buildItems(count: number): CollabBellNotificationItem[] {
    return Array.from({ length: count }, (_, idx) => ({
      id: `notif-${idx + 1}`,
      spaceId: `SPACE-${idx + 1}`,
      spaceName: `Space ${idx + 1}`,
      view: idx % 2 === 0 ? 'files' : 'chat',
      itemId: `item-${idx + 1}`,
      title: `Action item ${idx + 1}`,
      subtitle: `Needs review in Space ${idx + 1}`,
      timestamp: `${idx + 1}m`,
      variant: idx === 0 ? 'red' : 'blue',
      isUnread: true,
      rank: count - idx,
    }));
  }

  it('shows unread indicator dot only when GlobalNotify is true, UnreadCount > 0, and not AllMarkedRead', () => {
    const fixture = TestBed.createComponent(CollabNotificationsBellPopoverComponent);
    fixture.componentRef.setInput('GlobalNotify', true);
    fixture.componentRef.setInput('UnreadCount', 4);
    fixture.componentRef.setInput('AllMarkedRead', false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const trigger = host.querySelector<HTMLButtonElement>('[data-testid="bell-trigger"]')!;
    expect(trigger.getAttribute('aria-label')).toBe('Notifications');
    expect(host.querySelector('[data-testid="bell-unread-dot"]')).not.toBeNull();

    fixture.componentRef.setInput('AllMarkedRead', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="bell-unread-dot"]')).toBeNull();

    fixture.componentRef.setInput('AllMarkedRead', false);
    fixture.componentRef.setInput('GlobalNotify', false);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="bell-unread-dot"]')).toBeNull();
  });

  it('ranks and caps visible items at 7, emits ItemSelected, MarkAllReadRequested, and footer events', () => {
    const fixture = TestBed.createComponent(CollabNotificationsBellPopoverComponent);
    const selected: CollabBellItemSelection[] = [];
    let markAllCount = 0;
    let openNeedsCount = 0;
    let openSettingsCount = 0;

    fixture.componentInstance.ItemSelected.subscribe((ev) => selected.push(ev));
    fixture.componentInstance.MarkAllReadRequested.subscribe(() => {
      markAllCount += 1;
    });
    fixture.componentInstance.OpenAllNeeds.subscribe(() => {
      openNeedsCount += 1;
    });
    fixture.componentInstance.OpenEmailSettings.subscribe(() => {
      openSettingsCount += 1;
    });

    fixture.componentRef.setInput('GlobalNotify', true);
    fixture.componentRef.setInput('UnreadCount', 9);
    fixture.componentRef.setInput('Items', buildItems(10));
    fixture.componentRef.setInput('StatusSummary', {
      emailEnabled: true,
      emailCadence: 'instant',
      optedInSpaceCount: 3,
      optedInTaskCount: 5,
    });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('[data-testid="bell-trigger"]')!.click();
    fixture.detectChanges();

    expect(host.querySelector('[data-testid="bell-status-bar"]')?.textContent).toContain('Email alerts: Instant');
    expect(host.querySelector('[data-testid="bell-status-counts"]')?.textContent).toContain('3 spaces');
    expect(host.querySelector('[data-testid="bell-status-counts"]')?.textContent).toContain('5 tasks');

    const rows = host.querySelectorAll<HTMLButtonElement>('[data-testid="bell-item"]');
    expect(rows).toHaveLength(7);
    // Lowest rank value (rank = 1, item-10) should be ranked first
    expect(rows[0].textContent).toContain('Action item 10');

    host.querySelector<HTMLButtonElement>('[data-testid="bell-mark-all-read"]')!.click();
    expect(markAllCount).toBe(1);

    rows[0].click();
    fixture.detectChanges();
    expect(selected).toEqual([{ spaceId: 'SPACE-10', view: 'chat', itemId: 'item-10' }]);
    expect(host.querySelector('[data-testid="bell-popover"]')).toBeNull();

    // Re-open to test footer links
    host.querySelector<HTMLButtonElement>('[data-testid="bell-trigger"]')!.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="bell-open-all-needs"]')!.click();
    fixture.detectChanges();
    expect(openNeedsCount).toBe(1);

    host.querySelector<HTMLButtonElement>('[data-testid="bell-trigger"]')!.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="bell-open-email-settings"]')!.click();
    fixture.detectChanges();
    expect(openSettingsCount).toBe(1);
  });

  it('renders paused and in-app-only email states accurately', () => {
    const fixture = TestBed.createComponent(CollabNotificationsBellPopoverComponent);
    fixture.componentRef.setInput('IsOpen', true);
    fixture.componentRef.setInput('GlobalNotify', true);
    fixture.componentRef.setInput('Items', []);
    fixture.componentRef.setInput('StatusSummary', {
      emailEnabled: false,
      emailCadence: 'daily',
      optedInSpaceCount: 1,
      optedInTaskCount: 0,
    });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="bell-status-bar"]')?.textContent).toContain('In-app only (email off)');
    expect(host.querySelector('[data-testid="bell-empty-state"]')).not.toBeNull();

    fixture.componentRef.setInput('GlobalNotify', false);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="bell-status-bar"]')?.textContent).toContain('Notifications paused');
    expect(host.querySelector('[data-testid="bell-paused-state"]')).not.toBeNull();
  });
});

describe('CollabUserProfileComponent', () => {
  function sampleProfile(overrides?: Partial<CollabUserProfileState>): CollabUserProfileState {
    return {
      displayName: 'Maya Patel',
      roleLabel: 'Engagement Lead',
      email: 'maya@firm.com',
      phone: '+1 555-0100',
      showEmail: true,
      showPhone: true,
      globalNotify: true,
      emailEnabled: true,
      emailCadence: 'daily',
      mobilePushEnabled: true,
      notificationScope: 'opted-in',
      outlookSyncEnabled: true,
      autoCreateTeamsLinks: true,
      connectedAccountEmail: 'maya@firm.com',
      ...overrides,
    };
  }

  it('handles privacy tab toggles and client magic-link opt-out preview dialog', () => {
    const fixture = TestBed.createComponent(CollabUserProfileComponent);
    const updates: CollabUserProfileState[] = [];
    fixture.componentInstance.ProfileChanged.subscribe((p) => updates.push(p));
    fixture.componentRef.setInput('Profile', sampleProfile());
    fixture.componentRef.setInput('ActiveTab', 'privacy');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="profile-panel-privacy"]')).not.toBeNull();

    host.querySelector<HTMLButtonElement>('[data-testid="preview-magic-link-btn"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="magic-link-preview-dialog"]')).not.toBeNull();

    const optOutCheckbox = host.querySelector<HTMLInputElement>('[data-testid="magic-link-optout-checkbox"]')!;
    optOutCheckbox.click();
    fixture.detectChanges();

    host.querySelector<HTMLButtonElement>('[data-testid="magic-link-apply-btn"]')!.click();
    fixture.detectChanges();

    expect(host.querySelector('[data-testid="magic-link-preview-dialog"]')).toBeNull();
    expect(updates).toHaveLength(1);
    expect(updates[0].showEmail).toBe(false);
    expect(updates[0].showPhone).toBe(false);
  });

  it('calculates Email ON vs Email off chip and emits per-space/per-task opt-in events', () => {
    const fixture = TestBed.createComponent(CollabUserProfileComponent);
    const spaceEvents: CollabSpaceNotifyToggleEvent[] = [];
    const mutedTasks: string[] = [];

    fixture.componentInstance.SpaceNotifyToggled.subscribe((ev) => spaceEvents.push(ev));
    fixture.componentInstance.TaskNotifyMuted.subscribe((id) => mutedTasks.push(id));

    fixture.componentRef.setInput('Profile', sampleProfile());
    fixture.componentRef.setInput('ActiveTab', 'notifications');
    fixture.componentRef.setInput('SpaceOptions', [
      { spaceId: 'sp-1', spaceName: 'Northwind Audit', spaceType: 'Client', optedIn: true },
    ]);
    fixture.componentRef.setInput('OptedInTasks', [
      { taskId: 'task-9', taskTitle: 'Sign engagement letter', spaceId: 'sp-1', spaceName: 'Northwind Audit' },
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="email-status-chip"]')?.textContent?.trim()).toBe('Email ON');

    // Turning cadence to 'off' switches chip to Email off
    fixture.componentInstance.OnCadenceChange('off');
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="email-status-chip"]')?.textContent?.trim()).toBe('Email off');

    // Restoring cadence then turning master switch off disables dependent controls and shows Email off
    fixture.componentInstance.OnCadenceChange('instant');
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="email-status-chip"]')?.textContent?.trim()).toBe('Email ON');

    fixture.componentInstance.OnGlobalNotifyChange(false);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="email-status-chip"]')?.textContent?.trim()).toBe('Email off');
    const scopeAll = host.querySelector<HTMLInputElement>('[data-testid="scope-all"]')!;
    expect(scopeAll.disabled).toBe(true);

    // Re-enable master switch and test space opt-in checkbox + task mute button
    fixture.componentInstance.OnGlobalNotifyChange(true);
    fixture.detectChanges();
    const spaceCheck = host.querySelector<HTMLInputElement>('[data-testid="space-optin-sp-1"]')!;
    spaceCheck.click();
    expect(spaceEvents).toEqual([{ spaceId: 'sp-1', optedIn: false }]);

    host.querySelector<HTMLButtonElement>('[data-testid="mute-task-task-9"]')!.click();
    expect(mutedTasks).toEqual(['task-9']);
  });

  it('updates Teams & Outlook connection facts and emits CalendarPrefsChanged', () => {
    const fixture = TestBed.createComponent(CollabUserProfileComponent);
    const calEvents: CollabCalendarPrefsChangeEvent[] = [];
    fixture.componentInstance.CalendarPrefsChanged.subscribe((ev) => calEvents.push(ev));

    fixture.componentRef.setInput('Profile', sampleProfile());
    fixture.componentRef.setInput('ActiveTab', 'integrations');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="outlook-status-chip"]')?.textContent?.trim()).toBe('Connected');
    expect(host.querySelector('[data-testid="fact-calendar"]')?.textContent?.trim()).toBe(
      'Microsoft 365 · Syncing every 5 min',
    );
    expect(host.querySelector('[data-testid="fact-meetings"]')?.textContent?.trim()).toBe(
      'Microsoft Teams links enabled',
    );

    // Disconnecting Outlook also turns off Teams auto-links
    fixture.componentInstance.OnOutlookSyncChange(false);
    fixture.detectChanges();

    expect(host.querySelector('[data-testid="outlook-status-chip"]')?.textContent?.trim()).toBe('Not connected');
    expect(host.querySelector('[data-testid="fact-calendar"]')?.textContent?.trim()).toBe('Disconnected');
    expect(host.querySelector('[data-testid="fact-meetings"]')?.textContent?.trim()).toBe('Manual link entry');
    expect(calEvents).toEqual([{ outlookSyncEnabled: false, autoCreateTeamsLinks: false }]);
  });

  it('does not emit ProfileChanged on email keystroke (only blur/save) and calendar toggles emit only CalendarPrefsChanged', () => {
    const fixture = TestBed.createComponent(CollabUserProfileComponent);
    const profileUpdates: CollabUserProfileState[] = [];
    const calEvents: CollabCalendarPrefsChangeEvent[] = [];
    fixture.componentInstance.ProfileChanged.subscribe((p) => profileUpdates.push(p));
    fixture.componentInstance.CalendarPrefsChanged.subscribe((ev) => calEvents.push(ev));

    fixture.componentRef.setInput('Profile', sampleProfile());
    fixture.componentRef.setInput('ActiveTab', 'privacy');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const emailInput = host.querySelector<HTMLInputElement>('[data-testid="profile-email-input"]')!;
    emailInput.value = 'typing@example.com';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(profileUpdates).toHaveLength(0);

    // Blur commits the modified draft email once
    emailInput.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(profileUpdates).toHaveLength(1);
    expect(profileUpdates[0].email).toBe('typing@example.com');

    // Blurring again without changes does not emit a duplicate ProfileChanged event
    emailInput.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(profileUpdates).toHaveLength(1);

    // Clicking explicit Save commits another edited email
    emailInput.value = 'saved@example.com';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(profileUpdates).toHaveLength(1);
    host.querySelector<HTMLButtonElement>('[data-testid="profile-email-save-btn"]')!.click();
    fixture.detectChanges();
    expect(profileUpdates).toHaveLength(2);
    expect(profileUpdates[1].email).toBe('saved@example.com');

    // Privacy controls bind hideContactOnMagicLink and contactPrivacyMode and include them in payloads
    expect(host.querySelector('[data-testid="toggle-hide-magic-link"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="contact-privacy-mode-dropdown"]')).not.toBeNull();
    fixture.componentInstance.OnHideContactOnMagicLinkChange(false);
    fixture.componentInstance.OnContactPrivacyModeChange('Team Only');
    fixture.detectChanges();
    expect(profileUpdates).toHaveLength(4);
    expect(profileUpdates[2].hideContactOnMagicLink).toBe(false);
    expect(profileUpdates[3].contactPrivacyMode).toBe('Team Only');

    // Calendar toggles emit ONLY CalendarPrefsChanged and do NOT emit ProfileChanged
    fixture.componentRef.setInput('ActiveTab', 'integrations');
    fixture.detectChanges();
    const countBeforeCalendar = profileUpdates.length;
    fixture.componentInstance.OnOutlookSyncChange(false);
    fixture.componentInstance.OnOutlookSyncChange(true);
    fixture.componentInstance.OnAutoTeamsChange(false);
    fixture.detectChanges();

    expect(calEvents).toEqual([
      { outlookSyncEnabled: false, autoCreateTeamsLinks: false },
      { outlookSyncEnabled: true, autoCreateTeamsLinks: false },
      { outlookSyncEnabled: true, autoCreateTeamsLinks: false },
    ]);
    expect(profileUpdates).toHaveLength(countBeforeCalendar);
  });
});

describe('CollabMjDocsEditorComponent', () => {
  function sampleDoc(overrides?: Partial<CollabMjDocModel>): CollabMjDocModel {
    return {
      id: 'doc-100',
      artifactId: 'art-100',
      title: 'Q4 Audit Planning Memo',
      folder: 'Planning',
      band: 'Team',
      clientOrgName: 'Northwind Co.',
      content: '## Overview\nInitial scope notes.',
      lastSavedBy: 'Maya Patel',
      lastSavedWhen: '2h ago',
      activeAiVersionNumber: 2,
      versions: [
        {
          versionNumber: 1,
          authorName: 'Alex Kim',
          timestamp: 'Yesterday',
          changeNote: 'Initial draft',
          content: '## Overview\nDraft 1.',
        },
        {
          versionNumber: 2,
          authorName: 'Maya Patel',
          timestamp: '2h ago',
          changeNote: 'Added scope notes',
          content: '## Overview\nInitial scope notes.',
          isLatest: true,
        },
      ],
      ...overrides,
    };
  }

  it('renders top bar chips, applies formatting commands, saves new version, and emits Use for AI / Roll back', () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    const saved: CollabMjDocSaveEvent[] = [];
    const aiVersions: number[] = [];
    const rollbacks: number[] = [];
    let shareCalls = 0;

    fixture.componentInstance.SaveNewVersion.subscribe((ev) => saved.push(ev));
    fixture.componentInstance.ActiveAiVersionChanged.subscribe((v) => aiVersions.push(v));
    fixture.componentInstance.RollbackRequested.subscribe((v) => rollbacks.push(v));
    fixture.componentInstance.ShareRequested.subscribe(() => {
      shareCalls += 1;
    });

    fixture.componentRef.setInput('Document', sampleDoc());
    fixture.componentRef.setInput('CanEdit', true);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="docs-visibility-chip"]')?.textContent).toContain('Team only');
    expect(host.querySelector('[data-testid="docs-folder-label"]')?.textContent).toContain('Planning');
    expect(host.querySelector('[data-testid="docs-format-toolbar"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="version-ai-active-2"]')?.textContent).toContain('Active in AI scope');

    // Formatting button appends quote block
    host.querySelector<HTMLButtonElement>('[data-testid="fmt-quote"]')!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.DraftContent).toContain('> Quoted excerpt');

    // Share button works for Team doc
    host.querySelector<HTMLButtonElement>('[data-testid="docs-share-btn"]')!.click();
    expect(shareCalls).toBe(1);

    // Save new version emits draft payload
    fixture.componentInstance.DraftChangeNote = 'Added quote';
    host.querySelector<HTMLButtonElement>('[data-testid="docs-save-btn"]')!.click();
    expect(saved).toHaveLength(1);
    expect(saved[0].docId).toBe('doc-100');
    expect(saved[0].changeNote).toBe('Added quote');

    // Prior version v1 offers both Use for AI and Roll back
    host.querySelector<HTMLButtonElement>('[data-testid="use-for-ai-1"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="rollback-1"]')!.click();
    expect(aiVersions).toEqual([1]);
    expect(rollbacks).toEqual([1]);
    expect(host.querySelector('[data-testid="rollback-2"]')).toBeNull();
  });

  it('switches cleanly to read-only mode when !CanEdit or IsClientPreview', () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    fixture.componentRef.setInput('Document', sampleDoc({ band: 'Shared', content: '## Summary\n> Key callout\n- Item A' }));
    fixture.componentRef.setInput('CanEdit', false);
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="docs-visibility-chip"]')?.textContent).toContain('Shared with Northwind Co.');
    expect(host.querySelector('[data-testid="docs-format-toolbar"]')).toBeNull();
    expect(host.querySelector('[data-testid="docs-body-editor"]')).toBeNull();
    expect(host.querySelector('[data-testid="docs-body-readonly"]')?.textContent).toContain('Key callout');
    expect(host.querySelector<HTMLButtonElement>('[data-testid="docs-save-btn"]')!.disabled).toBe(true);
    expect(host.querySelector('[data-testid="rollback-1"]')).toBeNull();
  });

  it('renders # H1, ## H2, ### H3, **bold**, *italic*, and code safely without innerHTML and restores cursor selection on ApplyFormat', async () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    fixture.componentRef.setInput(
      'Document',
      sampleDoc({
        band: 'Shared',
        content: '# Top Heading\n## Section\n### Subheading\nSummary with **bold <script>alert(1)</script>**, *italic*, and `code`.',
      }),
    );
    fixture.componentRef.setInput('CanEdit', false);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const readonlyBody = host.querySelector('[data-testid="docs-body-readonly"]')!;
    expect(readonlyBody.querySelector('h1.ro-h1')?.textContent?.trim()).toBe('Top Heading');
    expect(readonlyBody.querySelector('h2.ro-h2')?.textContent?.trim()).toBe('Section');
    expect(readonlyBody.querySelector('h3.ro-h3')?.textContent?.trim()).toBe('Subheading');
    expect(readonlyBody.querySelector('strong')?.textContent).toBe('bold <script>alert(1)</script>');
    expect(readonlyBody.querySelector('em')?.textContent).toBe('italic');
    expect(readonlyBody.querySelector('code.ro-code')?.textContent).toBe('code');
    expect(readonlyBody.querySelector('script')).toBeNull();

    // Switch to editable and test cursor preservation during ApplyFormat('bold')
    fixture.componentRef.setInput('CanEdit', true);
    fixture.componentRef.setInput('Document', sampleDoc({ content: 'hello world' }));
    fixture.detectChanges();

    const textarea = host.querySelector<HTMLTextAreaElement>('[data-testid="docs-body-editor"]')!;
    textarea.value = 'hello world';
    textarea.selectionStart = 6;
    textarea.selectionEnd = 11;
    const focusSpy = vi.spyOn(textarea, 'focus');
    const selectionSpy = vi.spyOn(textarea, 'setSelectionRange');

    host.querySelector<HTMLButtonElement>('[data-testid="fmt-bold"]')!.click();
    fixture.detectChanges();
    await Promise.resolve();

    expect(fixture.componentInstance.DraftContent).toBe('hello **world**');
    expect(focusSpy).toHaveBeenCalled();
    expect(selectionSpy).toHaveBeenCalledWith(8, 13);
  });

  it('preserves unsaved drafts on AI active version / band updates and resets only on doc or version changes', () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    const initial = sampleDoc({ activeVersionId: 'ver-id-2', activeAiVersionNumber: 2 });
    fixture.componentRef.setInput('Document', initial);
    fixture.componentRef.setInput('CanEdit', true);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();

    fixture.componentInstance.DraftTitle = 'Unsaved Draft Title';
    fixture.componentInstance.DraftContent = 'Unsaved edits in progress';
    fixture.componentInstance.DraftChangeNote = 'WIP note';

    // Updating AI active version or band keeps unsaved draft intact
    fixture.componentRef.setInput('Document', { ...initial, activeAiVersionNumber: 1, band: 'Shared' });
    fixture.detectChanges();
    expect(fixture.componentInstance.DraftTitle).toBe('Unsaved Draft Title');
    expect(fixture.componentInstance.DraftContent).toBe('Unsaved edits in progress');
    expect(fixture.componentInstance.DraftChangeNote).toBe('WIP note');

    // Saving a new version (activeVersionId & versions change) resets drafts cleanly
    fixture.componentRef.setInput('Document', {
      ...initial,
      activeVersionId: 'ver-id-3',
      title: 'Saved v3',
      content: 'Server v3 content',
      versions: [
        ...initial.versions,
        {
          versionNumber: 3,
          authorName: 'Maya Patel',
          timestamp: 'Just now',
          changeNote: 'Saved v3',
          content: 'Server v3 content',
          isLatest: true,
        },
      ],
    });
    fixture.detectChanges();
    expect(fixture.componentInstance.DraftTitle).toBe('Saved v3');
    expect(fixture.componentInstance.DraftContent).toBe('Server v3 content');
    expect(fixture.componentInstance.DraftChangeNote).toBe('');
  });

  it('gates AI active version dropdown and Use for AI buttons on CanEdit && !IsClientPreview', () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    const aiVersions: number[] = [];
    fixture.componentInstance.ActiveAiVersionChanged.subscribe((v) => aiVersions.push(v));

    fixture.componentRef.setInput('Document', sampleDoc());
    fixture.componentRef.setInput('CanEdit', false);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="use-for-ai-1"]')).toBeNull();
    const dropdown = host.querySelector('[data-testid="docs-ai-version-dropdown"]');
    expect(dropdown).toBeTruthy();
    const combobox = dropdown?.querySelector('[role="combobox"]') as HTMLElement | null;
    expect(combobox?.getAttribute('aria-disabled')).toBe('true');
    expect(combobox?.classList.contains('mj-dropdown--disabled')).toBe(true);
    combobox?.click();
    fixture.detectChanges();
    expect(combobox?.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.mj-dropdown-panel')).toBeNull();

    // Programmatic handler call also respects CanEdit
    fixture.componentInstance.OnActiveAiVersionSelected(1);
    expect(aiVersions).toEqual([]);

    // Client Preview also gates AI controls even when CanEdit is true
    fixture.componentRef.setInput('CanEdit', true);
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="use-for-ai-1"]')).toBeNull();
    expect(combobox?.getAttribute('aria-disabled')).toBe('true');
    fixture.componentInstance.OnActiveAiVersionSelected(1);
    expect(aiVersions).toEqual([]);

    // When editable and not in Client Preview, AI controls become enabled
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="use-for-ai-1"]')).not.toBeNull();
    expect(combobox?.getAttribute('aria-disabled')).toBeNull();
  });

  it('renders unclosed **foo* and ***foo** literally in parseMjDocInlineSegments without mis-matching', () => {
    expect(parseMjDocInlineSegments('**foo*')).toEqual([{ text: '**foo*' }]);
    expect(parseMjDocInlineSegments('***foo**')).toEqual([{ text: '***foo**' }]);
    expect(parseMjDocInlineSegments('***both*** and **bold** and *italic* and `code`')).toEqual([
      { text: 'both', bold: true, italic: true },
      { text: ' and ' },
      { text: 'bold', bold: true },
      { text: ' and ' },
      { text: 'italic', italic: true },
      { text: ' and ' },
      { text: 'code', code: true },
    ]);
  });
});

describe('CollabSpaceSwitcherPopoverComponent', () => {
  const sampleSpaces: CollabSpaceSwitcherItem[] = [
    {
      id: 'AAAA1111-1111-1111-1111-111111111111',
      name: 'Northwind Client',
      level: 0,
      isStarred: true,
      hasActivity: true,
      status: 'Active',
    },
    {
      id: 'BBBB2222-2222-2222-2222-222222222222',
      name: 'Tax Sealed Subspace',
      level: 1,
      isSealed: true,
      status: 'Paused',
    },
    {
      id: 'CCCC3333-3333-3333-3333-333333333333',
      name: '2024 Archive',
      level: 0,
      status: 'Closed',
    },
  ];

  it('renders Needs you shortcut, filters starred & all spaces, matches UUIDs case-insensitively, and emits selection', () => {
    const fixture = TestBed.createComponent(CollabSpaceSwitcherPopoverComponent);
    const selectedIds: string[] = [];
    let needsClicked = 0;
    let homeClicked = 0;
    let newSpaceClicked = 0;

    fixture.componentInstance.SpaceSelected.subscribe((id) => selectedIds.push(id));
    fixture.componentInstance.NeedsRequested.subscribe(() => {
      needsClicked += 1;
    });
    fixture.componentInstance.HomeRequested.subscribe(() => {
      homeClicked += 1;
    });
    fixture.componentInstance.NewSpaceRequested.subscribe(() => {
      newSpaceClicked += 1;
    });

    fixture.componentRef.setInput('Spaces', sampleSpaces);
    fixture.componentRef.setInput('CurrentSpaceId', 'aaaa1111-1111-1111-1111-111111111111');
    fixture.componentRef.setInput('HasHome', true);
    fixture.componentRef.setInput('NeedsCount', 6);
    fixture.componentRef.setInput('CanCreateSpace', true);
    fixture.componentRef.setInput('IsOpen', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="space-switcher-trigger"]')?.textContent).toContain('Northwind Client');
    expect(host.querySelector('[data-testid="switcher-needs-count"]')?.textContent?.trim()).toBe('6');
    expect(host.querySelector('[data-testid="switcher-all-label"]')?.textContent).toContain('All spaces (3)');
    expect(host.querySelector('[data-testid="switcher-sealed-BBBB2222-2222-2222-2222-222222222222"]')).not.toBeNull();
    expect(
      host.querySelector('[data-testid="switcher-status-BBBB2222-2222-2222-2222-222222222222"]')?.textContent?.trim(),
    ).toBe('Paused');
    expect(
      host.querySelector('[data-testid="switcher-status-CCCC3333-3333-3333-3333-333333333333"]')?.textContent?.trim(),
    ).toBe('Closed');
    expect(
      host
        .querySelector('[data-testid="switcher-space-AAAA1111-1111-1111-1111-111111111111"]')
        ?.classList.contains('active'),
    ).toBe(true);

    // Filter down to "tax" via real DOM input
    const filterInput = host.querySelector<HTMLInputElement>('[data-testid="switcher-filter-input"]')!;
    filterInput.value = 'tax';
    filterInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="switcher-starred-section"]')).toBeNull();
    expect(host.querySelector('[data-testid="switcher-all-label"]')?.textContent).toContain('All spaces (1)');

    // Click filtered item
    host.querySelector<HTMLButtonElement>('[data-testid="switcher-space-BBBB2222-2222-2222-2222-222222222222"]')!.click();
    fixture.detectChanges();
    expect(selectedIds).toEqual(['BBBB2222-2222-2222-2222-222222222222']);

    // Re-open via trigger button to verify Needs you, Home, and New space buttons
    host.querySelector<HTMLButtonElement>('[data-testid="space-switcher-trigger"]')!.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="switcher-needs-shortcut"]')!.click();
    fixture.detectChanges();
    expect(needsClicked).toBe(1);

    host.querySelector<HTMLButtonElement>('[data-testid="space-switcher-trigger"]')!.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="switcher-home-btn"]')!.click();
    fixture.detectChanges();
    expect(homeClicked).toBe(1);

    host.querySelector<HTMLButtonElement>('[data-testid="space-switcher-trigger"]')!.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="switcher-new-space-btn"]')!.click();
    fixture.detectChanges();
    expect(newSpaceClicked).toBe(1);
  });
});

describe('CollabQuickJumpDialogComponent', () => {
  const sampleResults: CollabQuickJumpResult[] = [
    {
      id: 'file-1',
      category: 'file',
      title: 'Audit Report Draft.pdf',
      spaceId: 'sp-1',
      spaceName: 'Northwind',
      subtitle: 'Updated 10m ago',
    },
    {
      id: 'space-1',
      category: 'space',
      title: 'Audit Committee',
      spaceId: 'sp-2',
      subtitle: 'Board space',
    },
    {
      id: 'conv-1',
      category: 'conversation',
      title: 'Audit',
      spaceId: 'sp-1',
      spaceName: 'Northwind',
      subtitle: 'General discussion',
    },
  ];

  it('ranks exact title matches above prefix and substring matches and supports Arrow/Enter/Escape + Cmd+K navigation', () => {
    const fixture = TestBed.createComponent(CollabQuickJumpDialogComponent);
    const chosen: CollabQuickJumpResult[] = [];
    let closed = 0;
    let opened = 0;

    fixture.componentInstance.ResultSelected.subscribe((r) => chosen.push(r));
    fixture.componentInstance.CloseRequested.subscribe(() => {
      closed += 1;
    });
    fixture.componentInstance.OpenRequested.subscribe(() => {
      opened += 1;
    });

    fixture.componentRef.setInput('Items', sampleResults);
    fixture.componentRef.setInput('Visible', false);
    fixture.detectChanges();

    // Global Cmd+K when closed requests open
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
    expect(opened).toBe(1);

    fixture.componentRef.setInput('Visible', true);
    fixture.detectChanges();

    fixture.componentInstance.OnQueryChange('audit');
    fixture.detectChanges();

    // Exact match 'Audit' (conv-1) beats prefix matches ('Audit Committee' space-1, then 'Audit Report Draft.pdf' file-1)
    expect(fixture.componentInstance.RankedResults.map((r) => r.id)).toEqual(['conv-1', 'space-1', 'file-1']);

    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('[data-testid="quick-jump-input"]')!;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.ActiveIndex).toBe(1);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(chosen.map((r) => r.id)).toEqual(['space-1']);
    expect(closed).toBe(1);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toBe(2);
  });

  it('sets aria-controls to listbox ID and updates aria-activedescendant dynamically', () => {
    const fixture = TestBed.createComponent(CollabQuickJumpDialogComponent);
    fixture.componentRef.setInput('Items', sampleResults);
    fixture.componentRef.setInput('Visible', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>('[data-testid="quick-jump-input"]')!;
    const listbox = host.querySelector('[role="listbox"]')!;
    const options = Array.from(host.querySelectorAll('[role="option"]'));

    expect(listbox.id).toBe('mjc-quick-jump-listbox');
    expect(input.getAttribute('aria-controls')).toBe('mjc-quick-jump-listbox');
    expect(options.map((o) => o.id)).toEqual(['mjc-qj-opt-0', 'mjc-qj-opt-1', 'mjc-qj-opt-2']);
    expect(input.getAttribute('aria-activedescendant')).toBe('mjc-qj-opt-0');

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    expect(input.getAttribute('aria-activedescendant')).toBe('mjc-qj-opt-1');

    fixture.componentInstance.OnQueryChange('no-match-anywhere');
    fixture.detectChanges();
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
  });
});

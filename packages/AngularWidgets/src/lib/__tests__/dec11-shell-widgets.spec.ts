// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installBrowserStandIns } from './browser-stand-ins.ts';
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
  type CollabUserProfileState,
} from '../user-profile.component.ts';
import {
  CollabMjDocsEditorComponent,
  parseMjDocInlineSegments,
  type CollabMjDocModel,
  type CollabMjDocSaveEvent,
} from '../mj-docs-editor.component.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  installBrowserStandIns();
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

  async function openSettings(profile: CollabUserProfileState) {
    const fixture = TestBed.createComponent(CollabUserProfileComponent);
    fixture.componentRef.setInput('Profile', profile);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('hides email and phone from others when both contact boxes are cleared and saved', async () => {
    const fixture = await openSettings(sampleProfile());
    const updates: CollabUserProfileState[] = [];
    fixture.componentInstance.ProfileChanged.subscribe((p) => updates.push(p));
    const host = fixture.nativeElement as HTMLElement;

    const showEmail = host.querySelector<HTMLInputElement>('[data-testid="toggle-show-email"]')!;
    const showPhone = host.querySelector<HTMLInputElement>('[data-testid="toggle-show-phone"]')!;
    expect(showEmail.checked).toBe(true);
    expect(showPhone.checked).toBe(true);
    showEmail.click();
    showPhone.click();
    fixture.detectChanges();
    expect(updates).toHaveLength(0);

    host.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')!.click();
    expect(updates).toHaveLength(1);
    expect(updates[0].showEmail).toBe(false);
    expect(updates[0].showPhone).toBe(false);
  });

  it('keeps the saved magic-link contact privacy on Save without showing unbacked Outlook controls', async () => {
    const profileUpdates: CollabUserProfileState[] = [];

    // A profile that never chose: Save hides contact details on magic links and inherits the space policy
    const fresh = await openSettings(sampleProfile());
    fresh.componentInstance.ProfileChanged.subscribe((p) => profileUpdates.push(p));
    (fresh.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="profile-save"]')!.click();
    expect(profileUpdates).toHaveLength(1);
    expect(profileUpdates[0].hideContactOnMagicLink).toBe(true);
    expect(profileUpdates[0].contactPrivacyMode).toBe('Inherit');
    TestBed.resetTestingModule();
    document.body.innerHTML = '';

    // A saved choice survives Save unchanged
    const fixture = await openSettings(sampleProfile({ hideContactOnMagicLink: false, contactPrivacyMode: 'Team Only' }));
    fixture.componentInstance.ProfileChanged.subscribe((p) => profileUpdates.push(p));
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="profile-calendar"]')).toBeNull();

    host.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')!.click();
    expect(profileUpdates).toHaveLength(2);
    expect(profileUpdates[1].hideContactOnMagicLink).toBe(false);
    expect(profileUpdates[1].contactPrivacyMode).toBe('Team Only');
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

  it('switches cleanly to read-only mode in Client Preview even when CanEdit is true', () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    fixture.componentRef.setInput('Document', sampleDoc({ band: 'Shared', content: '## Summary\n> Key callout\n- Item A' }));
    fixture.componentRef.setInput('CanEdit', true);
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.componentRef.setInput('SpaceName', 'Northwind Audit');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="docs-audience"]')?.textContent?.trim()).toBe('Everyone in Northwind Audit can open this.');
    expect(host.querySelector('[data-testid="docs-format-toolbar"]')).toBeNull();
    expect(host.querySelector('[data-testid="docs-body-editor"]')).toBeNull();
    expect(host.querySelector('[data-testid="docs-title-input"]')).toBeNull();
    expect(host.querySelector('[data-testid="docs-body-readonly"] blockquote')?.textContent).toContain('Key callout');
    expect(host.querySelector('[data-testid="docs-save-btn"]')).toBeNull();
    expect(host.querySelector('[data-testid="docs-close-btn"]')?.textContent?.trim()).toBe('Close');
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
    expect(readonlyBody.querySelector('h1')?.textContent?.trim()).toBe('Top Heading');
    expect(readonlyBody.querySelector('h2')?.textContent?.trim()).toBe('Section');
    expect(readonlyBody.querySelector('h3')?.textContent?.trim()).toBe('Subheading');
    expect(readonlyBody.querySelector('strong')?.textContent).toBe('bold <script>alert(1)</script>');
    expect(readonlyBody.querySelector('em')?.textContent).toBe('italic');
    expect(readonlyBody.querySelector('code')?.textContent).toBe('code');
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

  it('gates the version-in-use and save handlers on CanEdit && !IsClientPreview', () => {
    const fixture = TestBed.createComponent(CollabMjDocsEditorComponent);
    const aiVersions: number[] = [];
    const saved: CollabMjDocSaveEvent[] = [];
    fixture.componentInstance.ActiveAiVersionChanged.subscribe((v) => aiVersions.push(v));
    fixture.componentInstance.SaveNewVersion.subscribe((ev) => saved.push(ev));

    fixture.componentRef.setInput('Document', sampleDoc());
    fixture.componentRef.setInput('CanEdit', false);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="docs-save-btn"]')).toBeNull();
    fixture.componentInstance.OnActiveAiVersionSelected(1);
    fixture.componentInstance.OnSaveNewVersion();
    expect(aiVersions).toEqual([]);
    expect(saved).toEqual([]);

    // Client Preview also gates them even when CanEdit is true
    fixture.componentRef.setInput('CanEdit', true);
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="docs-save-btn"]')).toBeNull();
    fixture.componentInstance.OnActiveAiVersionSelected(1);
    fixture.componentInstance.OnSaveNewVersion();
    expect(aiVersions).toEqual([]);
    expect(saved).toEqual([]);

    // When editable and not in Client Preview, they work
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="docs-save-btn"]')).not.toBeNull();
    fixture.componentInstance.OnActiveAiVersionSelected(1);
    fixture.componentInstance.OnSaveNewVersion();
    expect(aiVersions).toEqual([1]);
    expect(saved).toHaveLength(1);
    expect(saved[0].docId).toBe('doc-100');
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

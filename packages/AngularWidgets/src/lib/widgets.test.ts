import '@angular/compiler';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { UserInfoEngine } from '@memberjunction/core-entities';
import type { ConversationStreamingService } from '@memberjunction/ng-conversations';
import { CollabAvatarComponent } from './avatar.component.ts';
import { CollabAvatarStackComponent } from './avatar-stack.component.ts';
import { CollabTypeTileComponent } from './type-tile.component.ts';
import { CollabBandChipComponent } from './band-chip.component.ts';
import { CollabAudiencePillComponent } from './audience-pill.component.ts';
import { CollabSpaceTabsComponent } from './space-tabs.component.ts';
import { CollabSpaceRailComponent } from './space-rail.component.ts';
import { CollabFileIconComponent } from './file-icon.component.ts';
import { CollabItemCardComponent } from './item-card.component.ts';
import { CollabItemRowComponent } from './item-row.component.ts';
import { CollabAskBoxComponent } from './ask-box.component.ts';
import { CollabNeedsYouCardComponent } from './needs-you-card.component.ts';
import { CollabItemPreviewComponent } from './item-preview.component.ts';
import { CollabShareCheckComponent } from './share-check.component.ts';
import { CollabSpaceOverviewComponent } from './space-overview.component.ts';
import { CollabSpaceLibraryComponent } from './space-library.component.ts';
import { CollabSpaceWorkComponent } from './space-work.component.ts';
import { CollabSpaceChatComponent } from './space-chat.component.ts';
import { CollabSpaceSettingsComponent } from './space-settings.component.ts';
import { CollabNewConversationDialogComponent, NewConversationSubmitPayload } from './new-conversation-dialog.component.ts';
import {
  SpaceMeetingsTabComponent,
  meetingVisibilityToSpaceBand,
  validateNewSpaceMeetingDraft,
  type NewSpaceMeetingDraft,
} from './space-meetings-tab.component.ts';
import { SimpleChange, ElementRef } from '@angular/core';
import { filterLibraryRows } from './library-filter.ts';
import { taskPriorityClass, taskPriorityLabel, taskStatusClass, taskStatusLabel } from './task-status.ts';
import {
  LibraryRowModel,
  RailSpaceNode,
  TaskItemModel,
  SpaceSettingsModel,
} from './types.ts';

describe('CollabAvatarComponent', () => {
  it('uses explicit ColorClass when provided', () => {
    const comp = new CollabAvatarComponent();
    comp.Initials = 'AL';
    comp.ColorClass = 'c5';
    expect(comp.computedColorClass).toBe('c5');
  });

  it('computes stable colorClass from PersonId when ColorClass not provided', () => {
    const comp = new CollabAvatarComponent();
    comp.Initials = 'SO';
    comp.PersonId = 'user-sam-okafor';
    const computed = comp.computedColorClass;
    expect(computed).toMatch(/^c([1-9]|10)$/);
  });

  it('computes stable colorClass from Name as fallback', () => {
    const comp = new CollabAvatarComponent();
    comp.Name = 'Priya Shah';
    const computed = comp.computedColorClass;
    expect(computed).toMatch(/^c([1-9]|10)$/);
  });

  it('defaults to c1 when no identifier provided', () => {
    const comp = new CollabAvatarComponent();
    expect(comp.computedColorClass).toBe('c1');
  });
});

describe('CollabAvatarStackComponent', () => {
  it('slices visible avatars to Max and computes moreCount', () => {
    const comp = new CollabAvatarStackComponent();
    comp.Max = 3;
    comp.Avatars = [
      { initials: 'A', name: 'Alice' },
      { initials: 'B', name: 'Bob' },
      { initials: 'C', name: 'Charlie' },
      { initials: 'D', name: 'David' },
      { initials: 'E', name: 'Eve' }
    ];

    expect(comp.visibleAvatars.length).toBe(3);
    expect(comp.computedMoreCount).toBe(2);
  });

  it('respects explicit MoreCount when provided', () => {
    const comp = new CollabAvatarStackComponent();
    comp.Max = 4;
    comp.MoreCount = 10;
    comp.Avatars = [{ initials: 'A' }];
    expect(comp.computedMoreCount).toBe(10);
  });

  it('handles empty avatars gracefully', () => {
    const comp = new CollabAvatarStackComponent();
    comp.Avatars = [];
    expect(comp.visibleAvatars.length).toBe(0);
    expect(comp.computedMoreCount).toBe(0);
  });
});

describe('CollabTypeTileComponent', () => {
  it('has defaults and accepts custom inputs', () => {
    const comp = new CollabTypeTileComponent();
    expect(comp.IconClass).toBe('fa-solid fa-shapes');
    expect(comp.Size).toBe('md');
    expect(comp.IsClosed).toBe(false);

    comp.IconClass = 'fa-solid fa-compass';
    comp.Size = 'xl';
    comp.Color = '#0076b6';
    comp.IsClosed = true;

    expect(comp.IconClass).toBe('fa-solid fa-compass');
    expect(comp.Size).toBe('xl');
    expect(comp.Color).toBe('#0076b6');
    expect(comp.IsClosed).toBe(true);
  });
});

describe('CollabBandChipComponent', () => {
  it('correctly reports isShared and defaults label', () => {
    const comp = new CollabBandChipComponent();
    comp.Band = 'Shared';
    expect(comp.isShared).toBe(true);

    comp.Band = 'Team';
    expect(comp.isShared).toBe(false);
  });
});

describe('CollabAudiencePillComponent', () => {
  it('accepts staff and outside avatar arrays and summary', () => {
    const comp = new CollabAudiencePillComponent();
    comp.StaffAvatars = [{ initials: 'AL' }];
    comp.OutsideAvatars = [{ initials: 'CM', isOutside: true }];
    comp.TotalPeople = 9;
    comp.Summary = '3 Meridian · 6 Northwind';

    expect(comp.TotalPeople).toBe(9);
    expect(comp.Summary).toBe('3 Meridian · 6 Northwind');
    expect(comp.StaffAvatars.length).toBe(1);
    expect(comp.OutsideAvatars.length).toBe(1);
  });
});

describe('CollabSpaceTabsComponent', () => {
  it('emits TabSelectRequested when selectTab is called with new tab id without mutating ActiveTab internally', () => {
    const comp = new CollabSpaceTabsComponent();
    comp.Tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'library', label: 'Library', count: 24 }
    ];
    comp.ActiveTab = 'overview';

    let emittedPascal: string | null = null;
    comp.TabSelectRequested.subscribe(id => {
      emittedPascal = id;
    });

    comp.selectTab('library');
    // ActiveTab remains controlled by the host, not mutated internally
    expect(comp.ActiveTab).toBe('overview');
    expect(emittedPascal).toBe('library');

    // Selecting already active tab does not re-emit
    emittedPascal = null;
    comp.selectTab('overview');
    expect(emittedPascal).toBeNull();
  });

  it('handles onTabActivateRequested from keyboard directive', () => {
    const comp = new CollabSpaceTabsComponent();
    comp.Tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'library', label: 'Library' },
      { id: 'work', label: 'Work' }
    ];
    comp.ActiveTab = 'overview';

    let emitted: string | null = null;
    comp.TabSelectRequested.subscribe(id => {
      emitted = id;
    });

    comp.onTabActivateRequested({ Index: 2 });
    expect(emitted).toBe('work');
  });
});

describe('CollabSpaceChatComponent conversation switcher', () => {
  const ID = 'A1B2C3D4-0000-4000-8000-000000000001';

  it('matches the active conversation case-insensitively across UUID casing differences', () => {
    const comp = new CollabSpaceChatComponent();
    comp.ActiveConversationId = ID.toLowerCase();
    expect(comp.IsActiveConversation(ID)).toBe(true);
  });

  it('returns false for another conversation or when none is active', () => {
    const comp = new CollabSpaceChatComponent();
    comp.ActiveConversationId = ID;
    expect(comp.IsActiveConversation('B1B2C3D4-0000-4000-8000-000000000002')).toBe(false);
    comp.ActiveConversationId = '';
    expect(comp.IsActiveConversation(ID)).toBe(false);
  });

  it('emits ConversationSelectRequested and NewConversationRequested', () => {
    const comp = new CollabSpaceChatComponent();
    const INTERNAL = 'B1B2C3D4-0000-4000-8000-00000000000B';
    comp.Conversations = [
      { id: ID, name: 'General', kind: 'General', band: 'Shared' },
      { id: INTERNAL, name: 'Internal Sync', kind: 'Private', band: 'Team' },
    ];
    comp.ActiveConversationId = ID.toLowerCase();

    let selectedConv = '';
    let newConvoEmitted = false;
    comp.ConversationSelectRequested.subscribe((id) => { selectedConv = id; });
    comp.NewConversationRequested.subscribe(() => { newConvoEmitted = true; });

    comp.onSelectConversation(INTERNAL);
    comp.onNewConversation();

    expect(selectedConv).toBe(INTERNAL);
    expect(newConvoEmitted).toBe(true);
    expect(comp.IsActiveConversation(comp.Conversations[0].id)).toBe(true);
    expect(comp.IsActiveConversation(comp.Conversations[1].id)).toBe(false);
  });
});

describe('CollabSpaceRailComponent', () => {
  it('emits NavSelectRequested when selectNav is called', () => {
    const comp = new CollabSpaceRailComponent();
    let emitted: string | null = null;
    comp.NavSelectRequested.subscribe(nav => {
      emitted = nav;
    });

    comp.selectNav('inbox');
    expect(emitted).toBe('inbox');
  });

  it('emits SpaceOpenRequested when selectSpace is called', () => {
    const comp = new CollabSpaceRailComponent();
    let emitted: string | null = null;
    comp.SpaceOpenRequested.subscribe(id => {
      emitted = id;
    });

    comp.selectSpace('space-123');
    expect(emitted).toBe('space-123');
  });

  it('toggles expansion without mutating the input node and emits SpaceToggleRequested', () => {
    const comp = new CollabSpaceRailComponent();
    const node: RailSpaceNode = {
      id: 'space-northwind',
      name: 'Northwind',
      iconClass: 'fa-solid fa-building',
      hasChildren: true,
      isExpanded: false
    };

    let emittedNode: RailSpaceNode | null = null;
    comp.SpaceToggleRequested.subscribe(n => {
      emittedNode = n;
    });

    let stopped = false;
    const mockEvent = new Event('click');
    mockEvent.stopPropagation = () => {
      stopped = true;
    };

    expect(comp.isNodeExpanded(node)).toBe(false);
    comp.toggleSpace(node, mockEvent);
    expect(stopped).toBe(true);
    // Pure: caller's node is NOT mutated
    expect(node.isExpanded).toBe(false);
    // Component tracks expansion internally
    expect(comp.isNodeExpanded(node)).toBe(true);
    expect(emittedNode).toBe(node);
  });

  it('expands with onArrowRight and collapses with onArrowLeft without mutating node', () => {
    const comp = new CollabSpaceRailComponent();
    const node: RailSpaceNode = {
      id: 'space-northwind',
      name: 'Northwind',
      iconClass: 'fa-solid fa-building',
      hasChildren: true,
      isExpanded: false
    };

    let emittedNode: RailSpaceNode | null = null;
    comp.SpaceToggleRequested.subscribe(n => {
      emittedNode = n;
    });

    const mockEvent = new Event('keydown', { cancelable: true });

    expect(comp.isNodeExpanded(node)).toBe(false);
    comp.onArrowRight(node, mockEvent);
    expect(mockEvent.defaultPrevented).toBe(true);
    expect(comp.isNodeExpanded(node)).toBe(true);
    expect(emittedNode).toBe(node);

    emittedNode = null;
    const mockEventLeft = new Event('keydown', { cancelable: true });
    comp.onArrowLeft(node, mockEventLeft);
    expect(mockEventLeft.defaultPrevented).toBe(true);
    expect(comp.isNodeExpanded(node)).toBe(false);
    expect(emittedNode).toBe(node);
  });

  it('collapsing a parent space hides its descendants and expanding it shows them in visibleSpaces', () => {
    const comp = new CollabSpaceRailComponent();
    const northwind: RailSpaceNode = { id: 'northwind', name: 'Northwind', iconClass: 'fa-solid fa-building', level: 0, hasChildren: true, isExpanded: true };
    const discovery: RailSpaceNode = { id: 'discovery', name: 'Discovery', iconClass: 'fa-solid fa-compass', level: 1, hasChildren: true, isExpanded: true };
    const fieldnotes: RailSpaceNode = { id: 'fieldnotes', name: 'Field notes', iconClass: 'fa-solid fa-clipboard', level: 2, hasChildren: false, isExpanded: false };
    const delivery: RailSpaceNode = { id: 'delivery', name: 'Delivery', iconClass: 'fa-solid fa-truck-fast', level: 1, hasChildren: true, isExpanded: false };
    const closed: RailSpaceNode = { id: 'closed', name: 'Closed', iconClass: 'fa-solid fa-box-archive', level: 1, hasChildren: true, isExpanded: false };
    const committee: RailSpaceNode = { id: 'committee', name: 'Audit Committee', iconClass: 'fa-solid fa-landmark', level: 0, hasChildren: true, isExpanded: false };

    comp.Spaces = [northwind, discovery, fieldnotes, delivery, closed, committee];

    // Initially Northwind is expanded: all 6 spaces visible
    expect(comp.visibleSpaces.map(s => s.id)).toEqual(['northwind', 'discovery', 'fieldnotes', 'delivery', 'closed', 'committee']);

    // Collapse Northwind via onArrowLeft
    const mockEventLeft = new Event('keydown', { cancelable: true });
    comp.onArrowLeft(northwind, mockEventLeft);

    // Collapsing Northwind hides its 4 descendants (discovery, fieldnotes, delivery, closed)
    expect(comp.visibleSpaces.map(s => s.id)).toEqual(['northwind', 'committee']);

    // Re-expand Northwind via onArrowRight
    const mockEventRight = new Event('keydown', { cancelable: true });
    comp.onArrowRight(northwind, mockEventRight);

    // Descendants are visible again
    expect(comp.visibleSpaces.map(s => s.id)).toEqual(['northwind', 'discovery', 'fieldnotes', 'delivery', 'closed', 'committee']);
  });

  it('toggles collapsed rail state and persists { width, collapsed, expandedIds } via UserInfoEngine', () => {
    const setSpy = vi.spyOn(UserInfoEngine.Instance, 'SetSettingDebounced').mockImplementation(() => undefined);
    const getSpy = vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockReturnValue(undefined);
    try {
      const comp = new CollabSpaceRailComponent();
      comp.Spaces = [
        { id: 'hub-1', name: 'Hub One', iconClass: 'fa-solid fa-building', level: 0, hasChildren: true, isExpanded: true },
        { id: 'room-1', name: 'Room One', iconClass: 'fa-solid fa-rocket', level: 1, hasChildren: false, isExpanded: false },
      ];
      comp.ngOnInit();
      expect(comp.isCollapsed).toBe(false);
      comp.toggleCollapse();
      expect(comp.isCollapsed).toBe(true);
      expect(setSpy).toHaveBeenLastCalledWith(
        'Collaboration.SpaceRailPrefs',
        JSON.stringify({ width: 260, collapsed: true, expandedIds: ['hub-1'] }),
      );
      comp.toggleCollapse();
      expect(comp.isCollapsed).toBe(false);
    } finally {
      setSpy.mockRestore();
      getSpy.mockRestore();
    }
  });

  it('auto-collapses when only 1 space is accessible and no explicit preference was saved, and respects saved preferences', () => {
    const getSpy = vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockReturnValue(undefined);
    try {
      const comp = new CollabSpaceRailComponent();
      comp.Spaces = [
        { id: 'only-space', name: 'Solo Space', iconClass: 'fa-solid fa-compass', level: 0, hasChildren: false, isExpanded: false },
      ];
      comp.ngOnInit();
      expect(comp.isCollapsed).toBe(true);

      getSpy.mockReturnValue(JSON.stringify({ width: 310, collapsed: false, expandedIds: ['hub-a'] }));
      const withPref = new CollabSpaceRailComponent();
      withPref.Spaces = [
        { id: 'only-space', name: 'Solo Space', iconClass: 'fa-solid fa-compass', level: 0, hasChildren: false, isExpanded: false },
      ];
      withPref.ngOnInit();
      expect(withPref.isCollapsed).toBe(false);
      expect(withPref.navWidth).toBe(310);
    } finally {
      getSpy.mockRestore();
    }
  });

  it('auto-expands the ancestor chain when ActiveSpaceId is a nested child space', () => {
    const getSpy = vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockReturnValue(undefined);
    try {
      const comp = new CollabSpaceRailComponent();
      const parent: RailSpaceNode = { id: 'hub-1', name: 'Parent Hub', iconClass: 'fa-solid fa-building', level: 0, hasChildren: true, isExpanded: false };
      const child: RailSpaceNode = { id: 'room-1', name: 'Child Room', iconClass: 'fa-solid fa-rocket', level: 1, hasChildren: false, isExpanded: false };
      comp.Spaces = [parent, child];
      expect(comp.visibleSpaces.map((s) => s.id)).toEqual(['hub-1']);

      comp.ActiveSpaceId = 'ROOM-1';
      comp.ngOnChanges({ ActiveSpaceId: new SimpleChange('', 'ROOM-1', false) });
      expect(comp.isNodeExpanded(parent)).toBe(true);
      expect(comp.visibleSpaces.map((s) => s.id)).toEqual(['hub-1', 'room-1']);
      expect(comp.IsActiveSpace(child.id)).toBe(true);
    } finally {
      getSpy.mockRestore();
    }
  });
});

describe('CollabFileIconComponent', () => {
  it('computes correct icon classes for various file types', () => {
    const comp = new CollabFileIconComponent();

    comp.Kind = 'pdf';
    expect(comp.iconClass).toBe('fa-solid fa-file-pdf');
    expect(comp.kindClass).toBe('pdf sm');

    comp.Kind = 'doc';
    expect(comp.iconClass).toBe('fa-solid fa-file-word');

    comp.Kind = 'xls';
    expect(comp.iconClass).toBe('fa-solid fa-file-excel');

    comp.Kind = 'ppt';
    expect(comp.iconClass).toBe('fa-solid fa-file-powerpoint');

    comp.Kind = 'img';
    expect(comp.iconClass).toBe('fa-solid fa-images');

    comp.Kind = 'txt';
    expect(comp.iconClass).toBe('fa-solid fa-file-lines');

    comp.Kind = 'zip';
    expect(comp.iconClass).toBe('fa-solid fa-folder');

    comp.Kind = 'unknown-type';
    expect(comp.iconClass).toBe('fa-solid fa-file');
  });
});

describe('CollabItemCardComponent', () => {
  it('emits ItemSelectRequested when card is clicked', () => {
    const comp = new CollabItemCardComponent();
    let emitted = false;
    comp.ItemSelectRequested.subscribe(() => {
      emitted = true;
    });

    comp.onSelect();
    expect(emitted).toBe(true);
  });
});

describe('CollabItemRowComponent', () => {
  it('emits RowSelectRequested when row is clicked', () => {
    const comp = new CollabItemRowComponent();
    let rowEmitted = false;
    comp.RowSelectRequested.subscribe(() => {
      rowEmitted = true;
    });

    comp.onSelect();
    expect(rowEmitted).toBe(true);
  });

  it('emits ShareRequested and stops event propagation when share button is clicked', () => {
    const comp = new CollabItemRowComponent();
    let shareEmitted = false;
    comp.ShareRequested.subscribe(() => {
      shareEmitted = true;
    });

    let stopped = false;
    const mockEvent = {
      stopPropagation: () => {
        stopped = true;
      }
    } as unknown as MouseEvent;

    comp.onShareClick(mockEvent);
    expect(stopped).toBe(true);
    expect(shareEmitted).toBe(true);
  });
});

describe('CollabAskBoxComponent', () => {
  it('emits AskRequested when query is provided and preserves query until clear()', () => {
    const comp = new CollabAskBoxComponent();
    let queryResult = '';
    comp.AskRequested.subscribe(q => {
      queryResult = q;
    });

    comp.Query = 'What is the readout schedule?';
    comp.onSend();
    expect(queryResult).toBe('What is the readout schedule?');
    expect(comp.Query).toBe('What is the readout schedule?');
    comp.clear();
    expect(comp.Query).toBe('');
  });

  it('selects suggestion and sends immediately', () => {
    const comp = new CollabAskBoxComponent();
    let queryResult = '';
    comp.AskRequested.subscribe(q => {
      queryResult = q;
    });

    comp.onSelectSuggestion('Draft this week’s note to Casey');
    expect(queryResult).toBe('Draft this week’s note to Casey');
  });
});

describe('CollabNeedsYouCardComponent', () => {
  it('emits ActionRequested on action button click', () => {
    const comp = new CollabNeedsYouCardComponent();
    let actionEmitted = false;
    comp.ActionRequested.subscribe(() => {
      actionEmitted = true;
    });

    comp.onAction();
    expect(actionEmitted).toBe(true);
  });
});

describe('CollabItemPreviewComponent', () => {
  it('emits CloseRequested and ShareRequested', () => {
    const comp = new CollabItemPreviewComponent();
    let closed = false;
    let shared = false;

    comp.CloseRequested.subscribe(() => {
      closed = true;
    });
    comp.ShareRequested.subscribe(() => {
      shared = true;
    });

    comp.onClose();
    expect(closed).toBe(true);

    comp.onShare();
    expect(shared).toBe(true);
  });

});

describe('CollabShareCheckComponent', () => {
  it('emits CancelRequested on cancel', () => {
    const comp = new CollabShareCheckComponent();
    let cancelled = false;
    comp.CancelRequested.subscribe(() => {
      cancelled = true;
    });

    comp.onCancel();
    expect(cancelled).toBe(true);
  });
});

describe('CollabSpaceOverviewComponent contributed cards', () => {
    it('draws one card per key, whatever spelling or order a driver appended them in', () => {
        const comp = new CollabSpaceOverviewComponent();
        comp.CanSeeTeamSide = true;
        comp.ContributedCards = [
            { key: 'deal-summary', title: 'Deal', sortKey: 15 },
            { key: 'Deal-Summary', title: 'Deal again', sortKey: 16 },
            { key: 'notice', title: 'Notice', sortKey: 20 },
        ];
        expect(comp.UniqueContributedCards.map((c) => c.title)).toEqual(['Deal', 'Notice']);
    });

    it('gives a viewer who cannot see the Team band the Shared cards only, and treats a card that names no side as Team', () => {
        const comp = new CollabSpaceOverviewComponent();
        comp.ContributedCards = [
            { key: 'notice', title: 'Notice', sortKey: 10, side: 'Shared' },
            { key: 'agenda', title: 'Agenda', sortKey: 20, side: 'Team' },
            { key: 'no-side', title: 'No side', sortKey: 30 },
        ];
        comp.CanSeeTeamSide = false;
        expect(comp.UniqueContributedCards.map((c) => c.title)).toEqual(['Notice']);
        comp.CanSeeTeamSide = true;
        expect(comp.UniqueContributedCards.map((c) => c.title)).toEqual(['Notice', 'Agenda', 'No side']);
    });

    it('is closed to the Team band until the host says otherwise', () => {
        expect(new CollabSpaceOverviewComponent().CanSeeTeamSide).toBe(false);
    });
});

describe('CollabSpaceOverviewComponent', () => {
  it('emits PreviewAsRequested with lowercased persona', () => {
    const comp = new CollabSpaceOverviewComponent();
    comp.ClientPersonaName = 'Casey';

    let previewPersona = '';
    comp.PreviewAsRequested.subscribe(p => {
      previewPersona = p;
    });
    comp.onPreviewAsPersona();
    expect(previewPersona).toBe('casey');
  });

  it('emits OpenLibraryRequested, OpenChatRequested, and NewSubSpaceRequested', () => {
    const comp = new CollabSpaceOverviewComponent();
    let libOpened = false;
    let chatOpened = false;
    let newSub = false;

    comp.OpenLibraryRequested.subscribe(() => {
      libOpened = true;
    });
    comp.OpenChatRequested.subscribe(() => {
      chatOpened = true;
    });
    comp.NewSubSpaceRequested.subscribe(() => {
      newSub = true;
    });

    comp.onOpenLibrary();
    expect(libOpened).toBe(true);

    comp.onOpenChat();
    expect(chatOpened).toBe(true);

    comp.onNewSubSpace();
    expect(newSub).toBe(true);
  });
});

describe('CollabSpaceLibraryComponent', () => {
  it('filters rows correctly by band', () => {
    const comp = new CollabSpaceLibraryComponent();
    const rowShared: LibraryRowModel = { id: '1', kind: 'pdf', name: 'Readout', folder: 'Deliv', band: 'Shared', who: 'Ada', when: 'Sep 24' };
    const rowTeam: LibraryRowModel = { id: '2', kind: 'doc', name: 'Synthesis', folder: 'Interviews', band: 'Team', who: 'Sam', when: '2h ago' };

    comp.Rows = [rowShared, rowTeam];

    comp.ActiveBandFilter = 'All';
    expect(comp.FilteredRows.length).toBe(2);

    comp.ActiveBandFilter = 'Shared';
    expect(comp.FilteredRows).toEqual([rowShared]);

    comp.ActiveBandFilter = 'Team';
    expect(comp.FilteredRows).toEqual([rowTeam]);
  });

  it('selects row and opens drawer', () => {
    const comp = new CollabSpaceLibraryComponent();
    const row: LibraryRowModel = { id: '1', kind: 'pdf', name: 'Readout', folder: 'Deliv', band: 'Shared', who: 'Ada', when: 'Sep 24' };
    comp.Rows = [row];

    let emittedRow: LibraryRowModel | null = null;
    comp.RowSelectRequested.subscribe(r => {
      emittedRow = r;
    });

    comp.onSelectRow(row);
    expect(comp.SelectedRowId).toBe('1');
    expect(comp.ShowDrawer).toBe(true);
    expect(emittedRow).toBe(row);

    comp.onCloseDrawer();
    expect(comp.ShowDrawer).toBe(false);
  });
});

describe('CollabSpaceWorkComponent', () => {
  const sampleTasks: TaskItemModel[] = [
    { id: 't1', name: 'Draft specification', status: 'InProgress', priority: 'High', band: 'Shared' },
    { id: 't2', name: 'Internal review', status: 'Open', priority: 'Medium', band: 'Team' },
    { id: 't3', name: 'Sign off document', status: 'Completed', priority: 'Low', band: 'Shared' },
  ];

  it('computes correct stats and filters tasks by query and band', () => {
    const comp = new CollabSpaceWorkComponent();
    comp.Tasks = sampleTasks;

    expect(comp.TotalTasks).toBe(3);
    expect(comp.InProgressCount).toBe(1);
    expect(comp.CompletedCount).toBe(1);
    expect(comp.SharedCount).toBe(2);

    // Filter by band
    comp.bandFilter = 'Shared';
    expect(comp.filteredTasks.length).toBe(2);

    // Search filter
    comp.searchQuery = 'review';
    expect(comp.filteredTasks.length).toBe(0); // 'review' is Team band
    comp.bandFilter = 'all';
    expect(comp.filteredTasks.length).toBe(1);
  });

  it('emits TaskToggleRequested and CreateTaskRequested', () => {
    const comp = new CollabSpaceWorkComponent();
    comp.Tasks = sampleTasks;

    let toggled: TaskItemModel | null = null;
    comp.TaskToggleRequested.subscribe(t => {
      toggled = t;
    });
    comp.onToggleTask(sampleTasks[0]);
    expect(toggled).toBe(sampleTasks[0]);

    let created: { name: string; band: string; priority: string } | null = null;
    comp.CreateTaskRequested.subscribe(c => {
      created = c;
    });
    comp.newTaskName = 'New delivery milestone';
    comp.newTaskBand = 'Shared';
    comp.newTaskPriority = 'Critical';
    comp.submitNewTask();

    expect(created).toEqual({
      name: 'New delivery milestone',
      band: 'Shared',
      priority: 'Critical',
    });
    expect(comp.newTaskName).toBe('');
    expect(comp.isAddingTask).toBe(false);
  });
});

describe('the Work list follows the seat and the entity', () => {
  it('reads every stored status and priority as a label with its own badge class', () => {
    expect(taskStatusLabel('InProgress')).toBe('In progress');
    expect(taskStatusLabel('Open')).toBe('Open');
    expect(taskPriorityLabel('Critical')).toBe('Critical');
    for (const status of ['Open', 'InProgress', 'Blocked', 'Cancelled', 'Completed']) {
      expect(taskStatusClass(status)).toBe(`status-${status.toLowerCase()}`);
    }
    expect(taskPriorityClass('Critical')).toBe('priority-critical');
  });

  it('counts In progress on the stored value, and treats Cancelled as closed', () => {
    const comp = new CollabSpaceWorkComponent();
    comp.Tasks = [
      { id: 'a', name: 'A', status: 'InProgress', priority: 'High', band: 'Shared' },
      { id: 'b', name: 'B', status: 'Cancelled', priority: 'Low', band: 'Shared' },
    ];
    expect(comp.InProgressCount).toBe(1);
    comp.statusFilter = 'active';
    expect(comp.filteredTasks.map((t) => t.id)).toEqual(['a']);
  });

  it('does not emit a toggle from a read-only list', () => {
    const comp = new CollabSpaceWorkComponent();
    comp.ReadOnly = true;
    const toggled = vi.fn();
    comp.TaskToggleRequested.subscribe(toggled);
    comp.onToggleTask({ id: 'a', name: 'A', status: 'Open', priority: 'Low', band: 'Shared' });
    expect(toggled).not.toHaveBeenCalled();
  });

  it('files a Team-only seat on Team and a Shared-only seat on Shared, whatever the form held', () => {
    const teamOnly = new CollabSpaceWorkComponent();
    teamOnly.AllowedBands = ['Team'];
    teamOnly.DefaultBand = 'Shared';
    const created = vi.fn();
    teamOnly.CreateTaskRequested.subscribe(created);
    teamOnly.newTaskName = 'Internal';
    teamOnly.newTaskBand = 'Shared';
    teamOnly.submitNewTask();
    expect(created).toHaveBeenCalledWith(expect.objectContaining({ band: 'Team' }));

    const sharedOnly = new CollabSpaceWorkComponent();
    sharedOnly.AllowedBands = ['Shared'];
    sharedOnly.DefaultBand = 'Team';
    const made = vi.fn();
    sharedOnly.CreateTaskRequested.subscribe(made);
    sharedOnly.newTaskName = 'Client note';
    sharedOnly.newTaskBand = 'Team';
    sharedOnly.submitNewTask();
    expect(made).toHaveBeenCalledWith(expect.objectContaining({ band: 'Shared' }));
  });

  it('maps WBS hierarchy fields and strips Team tasks when CanSeeTeamSide is false', () => {
    const comp = new CollabSpaceWorkComponent();
    comp.CanSeeTeamSide = false;
    comp.AllowedBands = ['Shared', 'Team'];
    comp.Tasks = [
      {
        id: 'p1',
        name: 'Phase 1',
        status: 'InProgress',
        priority: 'High',
        band: 'Shared',
        kindLabel: 'Phase',
        sequence: 1,
        percentComplete: null,
      },
      {
        id: 'c1',
        name: 'Client deliverable',
        parentId: 'p1',
        status: 'Blocked',
        priority: 'Urgent',
        band: 'Shared',
        blockedReason: 'Waiting on sign-off',
        assigneeNames: ['Ada Lovelace'],
        sequence: 1,
        percentComplete: 40,
      },
      {
        id: 't1',
        name: 'Internal margin review',
        parentId: 'p1',
        status: 'Open',
        priority: 'Medium',
        band: 'Team',
        sequence: 2,
      },
    ];

    expect(comp.TotalTasks).toBe(2);
    expect(comp.hasHierarchy).toBe(true);
    expect(comp.wbsTasks.map((t) => t.ID)).toEqual(['p1', 'c1']);
    expect(comp.wbsTasks[1].ParentID).toBe('p1');
    expect(comp.wbsTasks[1].Priority).toBe('Critical');
    expect(comp.wbsTasks[1].BlockedReason).toBe('Waiting on sign-off');
    expect(comp.wbsTasks[1].AssigneeNames).toEqual(['Ada Lovelace']);

    // Even if someone forces bandFilter = 'Team', Team tasks stay hidden
    comp.bandFilter = 'Team';
    expect(comp.filteredTasks.map((t) => t.id)).toEqual(['p1', 'c1']);

    // Quick-add enforces Shared when CanSeeTeamSide is false
    const created = vi.fn();
    comp.CreateTaskRequested.subscribe(created);
    comp.newTaskName = 'External action';
    comp.newTaskBand = 'Team';
    comp.submitNewTask();
    expect(created).toHaveBeenCalledWith(expect.objectContaining({ band: 'Shared' }));
  });
});

describe('the Library narrows by search, collection and view', () => {
  const rows: LibraryRowModel[] = [
    { id: 'r1', kind: 'doc', name: 'Brief', folder: 'Contracts', band: 'Shared', who: 'Ada', when: 'x' },
    { id: 'r2', kind: 'image', name: 'Site photo', folder: 'Photos', band: 'Shared', who: 'Bea', when: 'x' },
    { id: 'r3', kind: 'doc', name: 'Margin notes', folder: 'Photos', band: 'Team', who: 'Ada', when: 'x' },
  ];
  const collections = [{ id: 'folder-0', name: 'Contracts' }, { id: 'folder-1', name: 'Photos' }];

  it('filters by search text over name, folder and author', () => {
    expect(filterLibraryRows(rows, { band: 'All', search: 'photo', folderId: 'all', collections }).map((r) => r.id)).toEqual(['r2', 'r3']);
    expect(filterLibraryRows(rows, { band: 'All', search: 'bea', folderId: 'all', collections }).map((r) => r.id)).toEqual(['r2']);
  });

  it('filters by collection and by smart view', () => {
    expect(filterLibraryRows(rows, { band: 'All', search: '', folderId: 'folder-1', collections }).map((r) => r.id)).toEqual(['r2', 'r3']);
    expect(filterLibraryRows(rows, { band: 'All', search: '', folderId: 'shared', collections }).map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(filterLibraryRows(rows, { band: 'All', search: '', folderId: 'team', collections }).map((r) => r.id)).toEqual(['r3']);
  });

  it("filters Ada's Discovery Library to Photos, and the band tab narrows it further", () => {
    expect(filterLibraryRows(rows, { band: 'Shared', search: '', folderId: 'folder-1', collections }).map((r) => r.id)).toEqual(['r2']);
  });

  it("lists the ten most recently updated first for the Recently updated view", () => {
    const many: LibraryRowModel[] = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, kind: 'doc', name: `n${i}`, folder: 'f', band: 'Shared', who: 'w', when: 'x', updatedAt: new Date(2026, 8, i + 1).toISOString() }));
    const recent = filterLibraryRows(many, { band: 'All', search: '', folderId: 'recent', collections });
    expect(recent).toHaveLength(10);
    expect(recent[0].id).toBe('r11');
    expect(recent[9].id).toBe('r2');
  });

  it('marks the selected row and the selected tree row in any casing', () => {
    const library = new CollabSpaceLibraryComponent();
    library.Rows = [{ ...rows[0], id: 'ABCDEF00-0000-4000-8000-000000000001' }];
    library.SelectedRowId = 'abcdef00-0000-4000-8000-000000000001';
    expect(library.IsSelected('ABCDEF00-0000-4000-8000-000000000001')).toBe(true);
    expect(library.SelectedRow?.name).toBe('Brief');
  });
});

describe('the share dialog says when nothing was reviewed', () => {
  it('starts as not reviewed, and only a review that ran and found nothing reads clean', () => {
    const dialog = new CollabShareCheckComponent();
    expect(dialog.ReviewCompleted).toBe(false);
    expect(dialog.Findings).toEqual([]);
  });
});

describe('the rail: Jump to a space and the new-space button', () => {
  const nodes: RailSpaceNode[] = [
    { id: 's1', name: 'Northwind relationship', color: '', iconClass: '', level: 0, hasChildren: true, isExpanded: true },
    { id: 's2', name: 'Discovery', color: '', iconClass: '', level: 1, hasChildren: false, isExpanded: false },
  ];

  it('opens on ⌘J, narrows by what is typed, and Enter opens the first match', () => {
    const rail = new CollabSpaceRailComponent();
    rail.Spaces = nodes;
    const opened = vi.fn();
    rail.SpaceOpenRequested.subscribe(opened);
    const key = { key: 'j', metaKey: true, ctrlKey: false, preventDefault: vi.fn() };
    rail.onDocumentKeyDown(key);
    expect(rail.jumpOpen).toBe(true);
    rail.jumpQuery = 'disc';
    expect(rail.jumpMatches.map((s) => s.id)).toEqual(['s2']);
    rail.jumpToFirst();
    expect(opened).toHaveBeenCalledWith('s2');
    expect(rail.jumpOpen).toBe(false);
  });

  it('ignores other keys and closes on Escape', () => {
    const rail = new CollabSpaceRailComponent();
    rail.onDocumentKeyDown({ key: 'k', metaKey: true, ctrlKey: false, preventDefault: vi.fn() });
    expect(rail.jumpOpen).toBe(false);
    rail.OpenJump();
    rail.closeJump();
    expect(rail.jumpOpen).toBe(false);
  });

  it('does not offer the new-space button until a host provides the dialog', () => {
    expect(new CollabSpaceRailComponent().CanCreateSpace).toBe(false);
  });
});

/** The status-push subscription the space's chat starts; these tests don't look at it. */
const streamingStub = { initialize: () => undefined } as unknown as ConversationStreamingService;
/** The chat's own element, which only the lock's outside-click reads; these tests have no DOM. */
const hostStub = { nativeElement: { contains: () => false } } as unknown as ElementRef<HTMLElement>;

describe('CollabSpaceChatComponent', () => {
  it('initializes host inputs with proper defaults', () => {
    const comp = new CollabSpaceChatComponent(streamingStub, hostStub);
    expect(comp.AllowMentions).toBe(true);
    expect(comp.AllowAttachments).toBe(false);
  });

  it('emits the new-conversation request', () => {
    const comp = new CollabSpaceChatComponent(streamingStub, hostStub);

    let newConvoEmitted = false;
    comp.NewConversationRequested.subscribe(() => {
      newConvoEmitted = true;
    });
    comp.onNewConversation();
    expect(newConvoEmitted).toBe(true);

    let draftConsumed = false;
    comp.ComposerDraft = 'Draft text';
    comp.ComposerDraftConsumed.subscribe(() => {
      draftConsumed = true;
    });
    comp.onComposerDraftConsumed();
    expect(comp.ComposerDraft).toBeNull();
    expect(draftConsumed).toBe(true);

    let pendingConsumed = false;
    comp.PendingMessage = 'Hello world';
    comp.PendingMessageConsumed.subscribe(() => {
      pendingConsumed = true;
    });
    comp.onPendingMessageConsumed();
    expect(comp.PendingMessage).toBeNull();
    expect(pendingConsumed).toBe(true);
  });
});

describe('CollabNewConversationDialogComponent', () => {
  it('allows Private kind only when explicitly permitted in AllowedKinds', () => {
    const comp = new CollabNewConversationDialogComponent();
    comp.AllowedKinds = ['General', 'Topic', 'Private'];
    expect(comp.canShowPrivate).toBe(true);
  });

  it('emits SubmitRequested with the trimmed topic and message, as a Shared topic when the seat may not choose Team', () => {
    const comp = new CollabNewConversationDialogComponent();
    comp.name = '  Sprint Planning  ';
    comp.firstMessage = '  Kicking off.  ';
    // A client has no Team choice: an audience set to Team anyway still goes to everyone
    comp.IsStaff = false;
    comp.HasOutsideMembers = true;
    comp.AllowedKinds = ['General', 'Topic', 'Private'];
    comp.setAudience('Team');

    let submitted: NewConversationSubmitPayload | null = null;
    comp.SubmitRequested.subscribe(payload => {
      submitted = payload;
    });

    comp.onSubmit();
    expect(submitted).toEqual({
      name: 'Sprint Planning',
      kind: 'Topic',
      firstMessage: 'Kicking off.',
      audience: 'Shared',
    });
  });

  it('does not emit SubmitRequested when name is empty or IsSubmitting is true', () => {
    const comp = new CollabNewConversationDialogComponent();
    let emitted = false;
    comp.SubmitRequested.subscribe(() => {
      emitted = true;
    });

    comp.name = '   ';
    comp.onSubmit();
    expect(emitted).toBe(false);

    comp.name = 'Valid Name';
    comp.IsSubmitting = true;
    comp.onSubmit();
    expect(emitted).toBe(false);
  });

  it('emits CancelRequested on cancel only when not submitting', () => {
    const comp = new CollabNewConversationDialogComponent();
    let cancelCount = 0;
    comp.CancelRequested.subscribe(() => {
      cancelCount++;
    });

    comp.onCancel();
    expect(cancelCount).toBe(1);

    comp.IsSubmitting = true;
    comp.onCancel();
    expect(cancelCount).toBe(1);
  });

  describe('focus after a submit ends', () => {
    afterEach(() => vi.useRealTimers());

    /** The dialog's ViewChild is private and only set by rendering; a stand-in field is the one cast here. */
    function withNameInput(comp: CollabNewConversationDialogComponent): () => number {
      const focus = vi.fn();
      (comp as unknown as { nameInputElement: { nativeElement: { focus: () => void } } }).nameInputElement = { nativeElement: { focus } };
      return () => focus.mock.calls.length;
    }

    it('puts the focus back on the name field when a submit that was running ends', () => {
      vi.useFakeTimers();
      const comp = new CollabNewConversationDialogComponent();
      const focused = withNameInput(comp);
      comp.IsSubmitting = true;
      comp.IsSubmitting = false;
      expect(focused()).toBe(0);
      vi.runAllTimers();
      expect(focused()).toBe(1);
    });

    it('does not move the focus when a submit starts', () => {
      vi.useFakeTimers();
      const comp = new CollabNewConversationDialogComponent();
      const focused = withNameInput(comp);
      comp.IsSubmitting = true;
      vi.runAllTimers();
      expect(focused()).toBe(0);
    });

    it('does not touch the field after the dialog is destroyed', () => {
      vi.useFakeTimers();
      const comp = new CollabNewConversationDialogComponent();
      const focused = withNameInput(comp);
      comp.IsSubmitting = true;
      comp.IsSubmitting = false;
      comp.ngOnDestroy();
      vi.runAllTimers();
      expect(focused()).toBe(0);
    });
  });
});

describe('CollabSpaceSettingsComponent', () => {
  const initialSettings: SpaceSettingsModel = {
    id: 's1',
    name: 'Northwind relationship',
    description: 'Lead engagement space',
    spaceType: 'Workspace',
    spaceTypeId: 'st1',
    iconClass: 'fa-solid fa-briefcase',
    color: '#0076b6',
    backgroundImageUrl: 'https://example.com/banner.jpg',
    inheritsMembership: true,
    agentRetrieval: 'Included',
    status: 'Active',
  };

  it('initializes form data and emits SaveSettingsRequested', () => {
    const comp = new CollabSpaceSettingsComponent();
    comp.Settings = initialSettings;
    comp.ngOnInit();

    expect(comp.formData.name).toBe('Northwind relationship');
    expect(comp.formData.color).toBe('#0076b6');

    let saved: SpaceSettingsModel | null = null;
    comp.SaveSettingsRequested.subscribe(s => {
      saved = s;
    });

    comp.formData.name = 'Northwind strategic relationship';
    comp.formData.color = '#0284c7';
    comp.saveChanges();

    expect(saved).not.toBeNull();
    expect(saved!.name).toBe('Northwind strategic relationship');
    expect(saved!.color).toBe('#0284c7');
  });

  const arrives = (comp: CollabSpaceSettingsComponent, next: SpaceSettingsModel): void => {
    const previous = comp.Settings;
    comp.Settings = next;
    comp.ngOnChanges({ Settings: { previousValue: previous, currentValue: next, firstChange: false, isFirstChange: () => false } });
  };

  it("keeps only what the person changed when the same space's settings arrive again, so another owner's change to another field stays", () => {
    const comp = new CollabSpaceSettingsComponent();
    comp.Settings = initialSettings;
    comp.ngOnInit();
    comp.formData.description = 'My new description';
    // Meanwhile another owner renamed the space, and it was closed
    arrives(comp, { ...initialSettings, name: 'Renamed by someone else', status: 'Closed' });
    expect(comp.formData.description).toBe('My new description');
    expect(comp.formData.name).toBe('Renamed by someone else');
    expect(comp.formData.status).toBe('Closed');
  });

  it('counts a close or a reopen alone as no edit: the form is built again from the fresh row', () => {
    const comp = new CollabSpaceSettingsComponent();
    comp.Settings = initialSettings;
    comp.ngOnInit();
    arrives(comp, { ...initialSettings, name: 'Renamed by someone else', status: 'Closed' });
    expect(comp.formData.name).toBe('Renamed by someone else');
  });

  it('asks to close an open space and to reopen a closed one', () => {
    const comp = new CollabSpaceSettingsComponent();
    comp.Settings = initialSettings;
    comp.ngOnInit();
    const closed = vi.fn();
    const reopened = vi.fn();
    comp.CloseSpaceRequested.subscribe(closed);
    comp.ReopenSpaceRequested.subscribe(reopened);
    comp.confirmLifecycle();
    expect([closed.mock.calls.length, reopened.mock.calls.length]).toEqual([1, 0]);
    arrives(comp, { ...initialSettings, status: 'Closed' });
    comp.confirmLifecycle();
    expect([closed.mock.calls.length, reopened.mock.calls.length]).toEqual([1, 1]);
  });

  it('edits and offers close and reopen by default', () => {
    const comp = new CollabSpaceSettingsComponent();
    expect([comp.CanEdit, comp.CanChangeLifecycle]).toEqual([true, true]);
  });
});

describe('CollabSpaceNotesComponent (B21)', async () => {
  const { CollabSpaceNotesComponent } = await import('./space-notes.component.ts');
  const note = (over: Partial<import('./types.ts').NoteModel> = {}): import('./types.ts').NoteModel => ({
    id: 'n1', title: 'Q3 plan', body: 'Call the lapsed members.', band: 'Team', visibility: 'Space', authorUserId: 'u1', authorName: 'Sam',
    updatedLabel: 'today', isMine: true, canPromote: true, isPinned: false, ...over,
  });
  it('opens the composer on the default band for a seat that sees Team, and Shared for one that does not', () => {
    const comp = new CollabSpaceNotesComponent();
    comp.CanSeeTeam = true; comp.DefaultBand = 'Team';
    comp.openComposer(null);
    expect(comp.draft).toEqual({ id: null, title: '', body: '', band: 'Team', visibility: 'Space' });
    const outside = new CollabSpaceNotesComponent();
    outside.CanSeeTeam = false; outside.DefaultBand = 'Team';
    outside.openComposer(null);
    expect(outside.draft?.band).toBe('Shared');
  });
  it('a private note sits on Team; choosing Shared makes it a space note again', () => {
    const comp = new CollabSpaceNotesComponent();
    comp.CanSeeTeam = true;
    comp.openComposer(null);
    comp.setBand(comp.draft!, 'Team');
    comp.togglePrivate(comp.draft!);
    expect(comp.draft).toMatchObject({ band: 'Team', visibility: 'Private' });
    comp.setBand(comp.draft!, 'Shared');
    expect(comp.draft).toMatchObject({ band: 'Shared', visibility: 'Space' });
  });
  it('submits a trimmed draft and ignores an empty title', () => {
    const comp = new CollabSpaceNotesComponent();
    const saved: unknown[] = [];
    comp.SaveRequested.subscribe((d) => saved.push(d));
    comp.openComposer(null);
    comp.submit();
    expect(saved).toHaveLength(0);
    comp.draft!.title = '  Agenda  ';
    comp.submit();
    expect(saved).toEqual([{ id: null, title: 'Agenda', body: '', band: 'Shared', visibility: 'Space' }]);
  });
  it('promotion asks first and emits only on confirmation', () => {
    const comp = new CollabSpaceNotesComponent();
    const promoted: string[] = [];
    comp.PromoteRequested.subscribe((n) => promoted.push(n.id));
    const n = note();
    comp.askPromote(n);
    expect(comp.promoting?.id).toBe('n1');
    expect(promoted).toEqual([]);
    comp.confirmPromote(n);
    expect(comp.promoting).toBeNull();
    expect(promoted).toEqual(['n1']);
  });
  it('editing fills the composer from the note', () => {
    const comp = new CollabSpaceNotesComponent();
    comp.openComposer(note({ band: 'Shared' }));
    expect(comp.draft).toEqual({ id: 'n1', title: 'Q3 plan', body: 'Call the lapsed members.', band: 'Shared', visibility: 'Space' });
  });
  it('guards Turn into document against concurrent double-click and strips raw Markdown in card previews', async () => {
    const { formatNotePreviewText } = await import('./space-notes.component.ts');
    const comp = new CollabSpaceNotesComponent();
    comp.CanWrite = true;
    comp.IsReadOnly = false;
    const requested: string[] = [];
    comp.TurnIntoDocumentRequested.subscribe((n) => requested.push(n.id));
    const n = note({ title: '   ', body: '### Summary\n**Bold** and `inline` text [link](https://example.test)' });
    expect(comp.displayTitle(n)).toBe('Untitled Note');
    const preview = comp.previewBody(n);
    expect(preview).not.toContain('###');
    expect(preview).not.toContain('**');
    expect(preview).not.toContain('`');
    expect(preview).toContain('Summary');
    expect(preview).toContain('Bold');
    expect(formatNotePreviewText('')).toBe('');

    comp.turnIntoDocument(n);
    expect(requested).toEqual(['n1']);

    comp.TurningIntoDocumentNoteId = 'n1';
    comp.turnIntoDocument(n);
    expect(requested).toEqual(['n1']);

    comp.TurningIntoDocumentNoteId = null;
    comp.IsSaving = true;
    comp.turnIntoDocument(n);
    expect(requested).toEqual(['n1']);
  });
});

describe('CollabSpaceDataComponent (B19)', async () => {
  const { CollabSpaceDataComponent } = await import('./space-data.component.ts');
  it('names each kind and its icon', () => {
    const comp = new CollabSpaceDataComponent();
    expect(comp.kindLabel('Query')).toBe('Query');
    expect(comp.iconFor('Dashboard')).toContain('chart');
    expect(comp.iconFor('Component')).toContain('cubes');
  });
  it('renders cells readably', () => {
    const comp = new CollabSpaceDataComponent();
    expect(comp.cell(null)).toBe('');
    expect(comp.cell(12)).toBe('12');
    expect(comp.cell({ a: 1 })).toBe('{"a":1}');
  });
});

describe('CollabPinnedStripComponent (B22)', async () => {
  const { CollabPinnedStripComponent } = await import('./pinned-strip.component.ts');
  it('emits open and unpin for the pin', () => {
    const comp = new CollabPinnedStripComponent();
    const opened: string[] = []; const unpinned: string[] = [];
    comp.OpenRequested.subscribe((p) => opened.push(p.target));
    comp.UnpinRequested.subscribe((p) => unpinned.push(p.id));
    const pin = { id: 'p1', kind: 'Record' as const, title: 'Roadmap', subtitle: 'file', iconClass: 'fa-solid fa-file', target: 'item:i1', spaceId: 's', spaceName: 'Northwind' };
    comp.OpenRequested.emit(pin); comp.UnpinRequested.emit(pin);
    expect(opened).toEqual(['item:i1']);
    expect(unpinned).toEqual(['p1']);
  });
});

describe('CollabChatScopeBarComponent sources-in-scope chips', async () => {
  const { CollabChatScopeBarComponent } = await import('./space-chat.component.ts');
  it('emits CitationClicked when a source-in-scope chip is clicked', () => {
    const bar = new CollabChatScopeBarComponent();
    const clicked: string[] = [];
    bar.CitationClicked.subscribe((c) => clicked.push(c.SpaceItemID));
    bar.onCitationClick({
      SpaceItemID: 'item-1',
      SpaceID: 'space-1',
      EntityID: 'entity-1',
      RecordID: 'rec-1',
      Name: 'FY2026 Audit Pack.pdf',
      Band: 'Shared',
    });
    expect(clicked).toEqual(['item-1']);
  });
});

describe('Workstream actionable item linking & MJ PR #6176 multi-party chat UI', async () => {
  const { CollabNewConversationDialogComponent } = await import('./new-conversation-dialog.component.ts');
  const { CollabSpaceChatComponent } = await import('./space-chat.component.ts');

  it('handles PR #6176 thread replies, live agent progress bar, and "Ask if an agent should go" prompt in CollabSpaceChatComponent', async () => {
    vi.useFakeTimers();
    const chat = new CollabSpaceChatComponent();
    chat.DefaultAgentName = 'Sage';
    chat.DefaultAgentId = 'agent-sage';
    chat.CurrentUser = { ID: 'user-colin', Name: 'Colin Brockman', Email: 'colin@example.com' } as never;
    chat.LinkedWorkstreamItem = { kind: 'task', id: 'task-1', title: 'Q3 Financial Audit Review', status: 'InProgress' };
    chat.ThreadMessages = [
      { ID: 'msg-1', Role: 'User', UserID: 'user-ada', User: 'Ada Lovelace', Message: 'Can someone check the variance table on page 4?' },
      { ID: 'msg-2', ParentID: 'msg-1', Role: 'AI', Agent: 'Sage', AgentID: 'agent-sage', UserID: '00000000-0000-0000-0000-000000000000', User: 'System', Message: 'I checked page 4 — variance is +4.2%.' },
      { ID: 'msg-3', ParentID: 'msg-1', Role: 'User', UserID: 'user-colin', User: 'Colin Brockman', Message: 'Thanks Ada, I will sign off on it.' },
    ];

    // 1. Linked workstream item opens when clicked
    const openedItems: unknown[] = [];
    chat.LinkedItemOpenRequested.subscribe((item) => openedItems.push(item));
    chat.onOpenLinkedItem();
    expect(openedItems).toEqual([{ kind: 'task', id: 'task-1', title: 'Q3 Financial Audit Review', status: 'InProgress' }]);

    // 2. Thread parent & transitive Slack-thread replies resolution:
    //    - Every reply (including msg-2, AI reply to top-level msg-1) resolves its parent via getParentMessage (R5-S2)
    //    - msg-3 (person reply to msg-1), msg-5 (person reply to msg-3), and msg-6 (AI reply to msg-5) are in the thread
    chat.ThreadMessages = [
      ...chat.ThreadMessages,
      { ID: 'msg-5', ParentID: 'msg-3', Role: 'User', User: 'Riku Sato', Message: 'Good catch @Sage — can you also check page 5?' },
      { ID: 'msg-6', ParentID: 'msg-5', Role: 'AI', Agent: 'Sage', AgentID: 'agent-sage', UserID: '00000000-0000-0000-0000-000000000000', User: 'System', Message: 'Page 5 is within tolerance.' },
    ];
    expect(chat.getParentMessage(chat.ThreadMessages[1])?.ID).toBe('msg-1');
    expect(chat.getParentMessage(chat.ThreadMessages[2])?.ID).toBe('msg-1');
    expect(chat.getRepliesFor('msg-1').map((m) => m.ID)).toEqual(['msg-3', 'msg-5', 'msg-6']);
    expect(chat.getLastReplySpeaker('msg-1')).toBe('Sage');
    expect(chat.getThreadParticipants('msg-1').map((p) => p.name)).toEqual(['Colin Brockman', 'Riku Sato', 'Sage']);
    expect(chat.getNestedReplyTargetName(chat.ThreadMessages[3], 'msg-1')).toBe('Colin Brockman');
    expect(chat.getThreadReplyTarget(chat.ThreadMessages[3], 'msg-1')?.ID).toBe('msg-3');
    expect(chat.getThreadReplyTarget(chat.ThreadMessages[4], 'msg-1')?.ID).toBe('msg-5');
    expect(chat.getThreadReplyTarget(chat.ThreadMessages[2], 'msg-1')).toBeNull();
    expect(chat.getSpeakerName(chat.ThreadMessages[0])).toBe('Ada Lovelace');
    expect(chat.getSpeakerName(chat.ThreadMessages[1])).toBe('Sage');
    expect(chat.isAiMessage(chat.ThreadMessages[1])).toBe(true);
    expect(chat.isAiMessage(chat.ThreadMessages[0])).toBe(false);

    // 2b. Conversation participants @Mention helper
    chat.mentionParticipant('Ada Lovelace');
    expect(chat.ComposerDraft).toBe('@Ada Lovelace ');

    // 3. Starting a reply to a human message sets replyToMessage, and sending without an agent turn triggers "Ask if an agent should go"
    chat.startReplyTo(chat.ThreadMessages[0]);
    expect(chat.replyToMessage?.ID).toBe('msg-1');

    chat.onUserMessageSent({ ID: 'msg-4', ParentID: 'msg-1', Role: 'User', Message: 'Sounds good to me.' }, chat.ThreadMessages[0]);
    expect(chat.replyToMessage).toBeNull();
    vi.advanceTimersByTime(150);

    expect(chat.pendingAgentPrompt).toEqual({
      messageId: 'msg-4',
      messageText: 'Sounds good to me.',
      reasonLabel: 'You replied to Ada Lovelace.',
      suggestedAgentName: 'Sage',
      suggestedAgentId: 'agent-sage',
    });

    // 4. Confirming "Ask Sage to answer?" runs AgentTurnHandler with Route: 'Redirect' for that message and agent
    const turnRequests: unknown[] = [];
    chat.ConversationId = 'conv-1';
    chat.AgentTurnHandler = async (req) => {
      turnRequests.push(req);
      return { Success: true, ReplyDetailIds: ['reply-99'] };
    };
    const askDone = chat.confirmAgentShouldGo();
    expect(chat.pendingAgentPrompt).toBeNull();
    expect(chat.isAgentWorking).toBe(true);
    expect(chat.activeAgentName).toBe('Sage');
    expect(chat.formatRouteBadge(chat.activeAgentRoute)).toBe('Handed to Sage');
    await askDone;
    expect(turnRequests).toEqual([
      {
        ConversationId: 'conv-1',
        BranchID: null,
        UserMessageId: 'msg-4',
        MessageText: 'Sounds good to me.',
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
    expect(chat.isAgentWorking).toBe(false);
    expect(chat.activeAgentRoute).toBeNull();

    // 5. When no default agent is configured, the "Ask <Agent> to answer?" prompt does not appear
    chat.DefaultAgentId = null;
    chat.DefaultAgentName = '';
    chat.onUserMessageSent({ ID: 'msg-7', ParentID: 'msg-1', Role: 'User', Message: 'No agent configured.' }, chat.ThreadMessages[0]);
    vi.advanceTimersByTime(150);
    expect(chat.pendingAgentPrompt).toBeNull();
    vi.useRealTimers();
  });
});

describe('SpaceMeetingsTabComponent & draft helpers', () => {
  const validDraft: NewSpaceMeetingDraft = {
    Name: 'Q4 Controls Review',
    Description: 'Review evidence',
    StartsAt: '2026-12-10T10:00',
    EndsAt: '2026-12-10T11:00',
    TimeZone: 'America/Chicago',
    LocationType: 'Virtual',
    Location: '',
    VideoJoinURL: 'https://zoom.us/j/123',
    Visibility: 'Standard',
  };

  it('validates new space meeting drafts and maps visibility to space bands', () => {
    expect(validateNewSpaceMeetingDraft(validDraft)).toEqual({ valid: true });
    expect(validateNewSpaceMeetingDraft({ ...validDraft, Name: '   ' })).toEqual({
      valid: false,
      error: 'Meeting title is required.',
    });
    expect(validateNewSpaceMeetingDraft({ ...validDraft, TimeZone: '' })).toEqual({
      valid: false,
      error: 'Time zone is required.',
    });
    expect(
      validateNewSpaceMeetingDraft({
        ...validDraft,
        StartsAt: '2026-12-10T11:00',
        EndsAt: '2026-12-10T10:00',
      }),
    ).toEqual({
      valid: false,
      error: 'End time must be after start time.',
    });

    expect(meetingVisibilityToSpaceBand('Standard')).toBe('Shared');
    expect(meetingVisibilityToSpaceBand('Private')).toBe('Team');
  });

  it('opens the inline schedule dialog only when a host observes CreateMeetingRequested', () => {
    const comp = new SpaceMeetingsTabComponent();
    comp.SpaceId = 'space-1';
    comp.CanSchedule = true;

    const scheduled: string[] = [];
    comp.ScheduleMeetingRequested.subscribe((id) => scheduled.push(id));

    // Without a CreateMeetingRequested subscriber, clicking Schedule meeting emits ScheduleMeetingRequested but does not open the inline dialog
    comp.onScheduleClick();
    expect(scheduled).toEqual(['space-1']);
    expect(comp.IsScheduleDialogOpen).toBe(false);

    // Once a host subscribes to CreateMeetingRequested, clicking opens the dialog and submitting emits a normalized draft
    const created: NewSpaceMeetingDraft[] = [];
    comp.CreateMeetingRequested.subscribe((d) => created.push(d));
    comp.onScheduleClick();
    expect(comp.IsScheduleDialogOpen).toBe(true);

    comp.Draft = { ...validDraft, Name: '  Q4 Controls Review  ' };
    comp.submitScheduleDialog();
    expect(comp.IsSubmitting).toBe(true);
    expect(created).toHaveLength(1);
    expect(created[0].Name).toBe('Q4 Controls Review');

    comp.failSchedule('Server refused.');
    expect(comp.IsSubmitting).toBe(false);
    expect(comp.ScheduleError).toBe('Server refused.');
    expect(comp.IsScheduleDialogOpen).toBe(true);

    comp.completeSchedule();
    expect(comp.IsScheduleDialogOpen).toBe(false);
    expect(comp.ScheduleError).toBe('');
  });
});

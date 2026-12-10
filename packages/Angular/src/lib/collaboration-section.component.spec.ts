// @vitest-environment jsdom
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Component, NO_ERRORS_SCHEMA, type Type } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { EntityFieldInfo, EntityInfo, UserInfo } from '@memberjunction/core';
import { FormResolverService } from '@memberjunction/ng-base-forms';
import { NavigationService, SharedService } from '@memberjunction/ng-shared';
import { DEFAULT_SPACE_RULES } from '@mj-biz-apps/collaboration-core';
import { CollaborationEngineBase } from '@mj-biz-apps/collaboration-engine-base';
import {
  mjBizAppsCollaborationSpaceEntity,
  mjBizAppsCollaborationSpaceTypeEntity,
  mjBizAppsCollaborationSpaceTypeStatusEntity,
} from '@mj-biz-apps/collaboration-entities';
import {
  CollabAudiencePillComponent,
  CollabHomeListComponent,
  CollabNewConversationDialogComponent,
  CollabNewSpaceDialogComponent,
  CollabPinnedStripComponent,
  CollabShareCheckDialogComponent,
  CollabSpaceChatComponent,
  CollabSpaceDataComponent,
  CollabSpaceLibraryComponent,
  CollabSpaceNotesComponent,
  CollabSpacePeopleComponent,
  CollabSpaceRailComponent,
  CollabUploadDialogComponent,
} from '@mj-biz-apps/collaboration-ng-widgets';
import { ApprovalInboxComponent, MyTasksComponent, TaskEditPanelComponent } from '@mj-biz-apps/tasks-ng';
import { MJReactModule } from '@memberjunction/ng-react';
import { CollaborationSectionResource } from './collaboration-section.component.ts';
import { CollaborationNoAccessComponent } from './no-access.component.ts';
import { SpaceDetailsViewComponent } from './space-details-view.component.ts';
import { CollabSpaceWorkWorkspaceComponent } from './space-work-workspace.component.ts';

const here = dirname(fileURLToPath(import.meta.url));
const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TYPE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SPACE_ACTIVE_ID = '11111111-1111-4111-8111-111111111111';
const SPACE_CLOSED_ID = '22222222-2222-4222-8222-222222222222';
const ACTIVE_STATUS_ID = '33333333-3333-4333-8333-333333333331';
const CLOSED_STATUS_ID = '33333333-3333-4333-8333-333333333332';

const RAW_COLOR_PATTERN = new RegExp('#[0-9a-fA-F]{3,8}\\b|\\b(?:rg' + 'ba?|hs' + 'la?)\\(', 'g');

beforeAll(() => {
  try {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  } catch {
    // Test environment already initialized by another spec in the same worker
  }
});

function declareComponent<T>(target: Type<T>, metadata: Component): void {
  Component({ standalone: true, ...metadata })(target);
}

class RailStub {
  public ActiveNav = 'home';
  public Spaces: object[] = [];
  public ActiveSpaceId = '';
  public MyTaskCount = 0;
  public InboxCount = 0;
  public CanCreateSpace = false;
}
declareComponent(RailStub, {
  selector: 'mjc-space-rail',
  template: '<nav class="rail-stub"></nav>',
  inputs: ['ActiveNav', 'Spaces', 'ActiveSpaceId', 'MyTaskCount', 'InboxCount', 'CanCreateSpace'],
});

class AudiencePillStub {
  public StaffAvatars: object[] = [];
  public OutsideAvatars: object[] = [];
  public TotalPeople = 0;
  public Summary = '';
}
declareComponent(AudiencePillStub, {
  selector: 'mjc-audience-pill',
  template: '<span class="aud-stub"></span>',
  inputs: ['StaffAvatars', 'OutsideAvatars', 'TotalPeople', 'Summary'],
});

class NoAccessStub {
  public Seats: object[] = [];
}
declareComponent(NoAccessStub, {
  selector: 'mjc-no-access',
  template: '<div class="no-access-stub"></div>',
  inputs: ['Seats'],
});

const providerCleanups: Array<() => void> = [];

function buildEntityInfoWithFields(id: string, name: string, fieldNames: readonly string[]): EntityInfo {
  const entityInfo = new EntityInfo({
    ID: id,
    Name: name,
    SchemaName: '__mj_BizAppsCollaboration',
    BaseView: 'vwEntity',
    BaseTable: 'Entity',
    AllowCreateAPI: true,
    AllowUpdateAPI: true,
  });
  for (const fieldName of fieldNames) {
    entityInfo.Fields.push(
      new EntityFieldInfo({
        Name: fieldName,
        DisplayName: fieldName,
        Type: fieldName.startsWith('Is') || fieldName === 'ReadOnly' || fieldName === 'Visible' || fieldName === 'InheritsMembership'
          ? 'bit'
          : 'nvarchar',
        IsPrimaryKey: fieldName === 'ID',
        AllowsNull: fieldName !== 'ID',
        AllowUpdateAPI: fieldName !== 'ID',
      }),
    );
  }
  return entityInfo;
}

function buildSpaceEntityInfo(): EntityInfo {
  return buildEntityInfoWithFields('entity-spaces-spec', 'MJ_BizApps_Collaboration: Spaces', [
    'ID',
    'SpaceTypeID',
    'ParentID',
    'Name',
    'Description',
    'OwnerID',
    'InheritsMembership',
    'AgentRetrieval',
    'ClosedAt',
    'StatusID',
    'IconClass',
    'Color',
    'Configuration',
  ]);
}

function makeStatus(id: string, code: string, name: string, isTerminal: boolean, readOnly: boolean): mjBizAppsCollaborationSpaceTypeStatusEntity {
  const info = buildEntityInfoWithFields(
    `status-${code}`,
    'MJ_BizApps_Collaboration: Space Type Statuses',
    ['ID', 'SpaceTypeID', 'Code', 'Name', 'Sequence', 'IsDefault', 'ReadOnly', 'Visible', 'AgentRetrieval', 'CanChangeAfter', 'NotifyMembersOnEnter', 'IsTerminal'],
  );
  const status = new mjBizAppsCollaborationSpaceTypeStatusEntity(info);
  status.ID = id;
  status.SpaceTypeID = TYPE_ID;
  status.Code = code;
  status.Name = name;
  status.Sequence = isTerminal ? 2 : 1;
  status.IsDefault = !isTerminal;
  status.ReadOnly = readOnly;
  status.Visible = true;
  status.AgentRetrieval = 'Included';
  status.CanChangeAfter = !isTerminal;
  status.NotifyMembersOnEnter = false;
  status.IsTerminal = isTerminal;
  return status;
}

function configureSectionTestBed(queryParams: Record<string, string>) {
  const activeApp$ = new BehaviorSubject<{ Name: string } | null>({ Name: 'Collaboration' });
  const navStub = {
    AppManager: {
      GetActiveApp: () => activeApp$.value,
      ActiveApp: activeApp$.asObservable(),
    },
    QueryParamChanged$: new Subject(),
    ObserveTabQueryParams: () => new BehaviorSubject(queryParams),
    IsTabShowingResource: () => true,
    GetTabQueryParams: () => queryParams,
    SetAgentContext: vi.fn(),
    UpdateTabQueryParams: vi.fn(),
    OpenEntityRecord: vi.fn(),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: NavigationService, useValue: navStub },
      { provide: FormResolverService, useValue: { ResolveFormForEntity: async () => ({ kind: 'none' }) } },
    ],
  });

  TestBed.overrideComponent(CollaborationSectionResource, {
    remove: {
      imports: [
        CollabSpaceRailComponent,
        CollabAudiencePillComponent,
        CollaborationNoAccessComponent,
        SpaceDetailsViewComponent,
        CollabSpaceLibraryComponent,
        CollabSpaceWorkWorkspaceComponent,
        CollabSpaceChatComponent,
        CollabSpacePeopleComponent,
        CollabSpaceNotesComponent,
        CollabPinnedStripComponent,
        CollabSpaceDataComponent,
        CollabNewConversationDialogComponent,
        CollabNewSpaceDialogComponent,
        CollabUploadDialogComponent,
        CollabShareCheckDialogComponent,
        CollabHomeListComponent,
        TaskEditPanelComponent,
        MJReactModule,
        MyTasksComponent,
        ApprovalInboxComponent,
      ],
    },
    add: {
      imports: [RailStub, AudiencePillStub, NoAccessStub],
      schemas: [NO_ERRORS_SCHEMA],
    },
  });

  return { navStub };
}

function setupProviders(options: {
  rawSpaces: CollaborationSectionResource['rawSpaces'];
  counts?: { SharedFiles: number; OpenTasks: number; AwaitingApproval: number };
  configGrants?: Array<{ GrantID: string; Kind: string; TargetRecordID: string; Label?: string; Band: 'Team' | 'Shared'; Level: 'App' | 'Type' | 'Space' }>;
  dataReach?: Array<{ Entity: string; Path: string; AnchorRole: string; Band: 'Team' | 'Shared'; Fields: string[] }>;
  anchors?: Array<{ ID: string; Role: string; Entity: string; EntityID: string; RecordID: string; IsPrimary: boolean }>;
  personId?: string | null;
}) {
  const spaceEntityInfo = buildSpaceEntityInfo();
  const activeSpace = new mjBizAppsCollaborationSpaceEntity(spaceEntityInfo);
  activeSpace.ID = SPACE_ACTIVE_ID;
  activeSpace.Name = 'Audit Committee';
  activeSpace.SpaceTypeID = TYPE_ID;
  vi.spyOn(activeSpace, 'Load').mockResolvedValue(true);

  const typeInfo = buildEntityInfoWithFields(
    'entity-space-types-spec',
    'MJ_BizApps_Collaboration: Space Types',
    ['ID', 'Code', 'Name', 'UIDriverClass', 'MessagingPanel', 'LibraryPanel', 'WorkPanel', 'DefaultBand'],
  );
  const spaceType = new mjBizAppsCollaborationSpaceTypeEntity(typeInfo);
  spaceType.ID = TYPE_ID;
  spaceType.Code = 'board';
  spaceType.Name = 'Board';
  spaceType.MessagingPanel = true;
  spaceType.LibraryPanel = true;
  spaceType.WorkPanel = true;
  spaceType.DefaultBand = 'Shared';

  const activeStatus = makeStatus(ACTIVE_STATUS_ID, 'Active', 'Active', false, false);
  const closedStatus = makeStatus(CLOSED_STATUS_ID, 'Closed', 'Closed', true, true);
  const currentUser = new UserInfo(undefined, { ID: USER_ID, Name: 'Ada Owner', Type: 'Owner', UserRoles: [] });
  const counts = options.counts ?? { SharedFiles: 7, OpenTasks: 3, AwaitingApproval: 2 };

  const runSingleView = async (params: { EntityName: string }) => {
    if (params.EntityName === 'MJ_BizApps_Collaboration: Spaces') {
      return { Success: true, Results: options.rawSpaces };
    }
    if (params.EntityName === 'MJ_BizApps_Collaboration: Space Members') {
      return {
        Success: true,
        Results: [{ ID: 'seat-1', SpaceID: SPACE_ACTIVE_ID, UserID: USER_ID, SpaceRoleTypeID: 'role-owner-1', Status: 'Active', Band: 'Team' }],
      };
    }
    if (params.EntityName === 'MJ_BizApps_Collaboration: Space Anchors') {
      return { Success: true, Results: options.anchors ?? [] };
    }
    return { Success: true, Results: [] };
  };

  const providerStub = {
    CurrentUser: currentUser,
    Authorizations: [],
    AuthorizationRoles: [],
    EntityByName: (name: string) => (name === 'MJ_BizApps_Collaboration: Spaces' ? spaceEntityInfo : undefined),
    GetEntityObject: async (entityName: string) => (entityName === 'MJ_BizApps_Collaboration: Spaces' ? activeSpace : {}),
    RunView: runSingleView,
    RunViews: async (queries: Array<{ EntityName: string }>) => Promise.all(queries.map((q) => runSingleView(q))),
    GetRecordFavoriteStatus: async () => false,
    ExecuteGQL: async (query: string) => {
      if (query.includes('GetSpaceConfiguration')) {
        return {
          GetSpaceConfiguration: {
            Success: true,
            ConfigurationJSON: JSON.stringify({
              Settings: {},
              Audience: 'StaffAndParticipants',
              Grants: {
                View: options.configGrants ?? [],
                Query: [],
                Dashboard: [],
                Component: [],
                Action: [],
              },
              DefaultAgentGrantID: null,
              DataReach: options.dataReach ?? [],
              Chain: [],
              ReplacedKinds: [],
              Rules: DEFAULT_SPACE_RULES,
            }),
            Full: true,
          },
        };
      }
      if (query.includes('GetHomeCounts')) {
        return { GetHomeCounts: { Success: true, ...counts } };
      }
      return {};
    },
  };

  const proto = CollaborationSectionResource.prototype;
  const origProvider = Object.getOwnPropertyDescriptor(proto, 'ProviderToUse');
  const origRunView = Object.getOwnPropertyDescriptor(proto, 'RunViewToUse');
  Object.defineProperty(proto, 'ProviderToUse', { configurable: true, get: () => providerStub });
  Object.defineProperty(proto, 'RunViewToUse', { configurable: true, get: () => providerStub });
  providerCleanups.push(() => {
    if (origProvider) Object.defineProperty(proto, 'ProviderToUse', origProvider);
    else Reflect.deleteProperty(proto, 'ProviderToUse');
    if (origRunView) Object.defineProperty(proto, 'RunViewToUse', origRunView);
    else Reflect.deleteProperty(proto, 'RunViewToUse');
  });

  vi.spyOn(CollaborationEngineBase.Instance, 'Config').mockResolvedValue();
  vi.spyOn(CollaborationEngineBase.Instance, 'SpaceTypes', 'get').mockReturnValue([spaceType]);
  vi.spyOn(CollaborationEngineBase.Instance, 'SpaceTypeById').mockReturnValue(spaceType);
  vi.spyOn(CollaborationEngineBase.Instance, 'StatusesForType').mockReturnValue([activeStatus, closedStatus]);
  vi.spyOn(CollaborationEngineBase.Instance, 'EffectiveStatusForSpace').mockImplementation((raw) =>
    raw.StatusID === CLOSED_STATUS_ID ? closedStatus : activeStatus,
  );
  vi.spyOn(CollaborationEngineBase.Instance, 'DefaultStatusForType').mockReturnValue(activeStatus);
  vi.spyOn(CollaborationEngineBase.Instance, 'FirstTerminalStatusForType').mockReturnValue(closedStatus);
  vi.spyOn(CollaborationEngineBase.Instance, 'UserMayAdministerSpaces').mockReturnValue(true);
  vi.spyOn(CollaborationEngineBase.Instance, 'UserCanConfigureSpaces').mockResolvedValue(true);
  vi.spyOn(CollaborationEngineBase.Instance, 'UserCanReopenSpace').mockResolvedValue(true);
  vi.spyOn(CollaborationEngineBase.Instance, 'UserCanCloseSpace').mockResolvedValue(true);
  vi.spyOn(CollaborationEngineBase.Instance, 'ReachedSeat').mockResolvedValue({
    seat: { spaceId: SPACE_ACTIVE_ID, userId: USER_ID, status: 'Active', band: 'Team', roleId: 'role-owner-1' },
    role: {
      level: 100,
      maxGrantableLevel: 100,
      canInvite: true,
      canPromoteBand: true,
      canSeeTeamBand: true,
      isOwnerRole: true,
      canContribute: true,
    },
    inherited: false,
  });

  return { providerStub };
}

async function flushAsyncWork(cycles = 5): Promise<void> {
  for (let i = 0; i < cycles; i += 1) {
    await new Promise((resolveFn) => setTimeout(resolveFn, 0));
  }
}

afterEach(() => {
  while (providerCleanups.length > 0) {
    providerCleanups.pop()?.();
  }
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('CollaborationSectionResource (UI primitives adoption)', () => {
  it('renders Home with <mj-surface>, 5 <mj-stat-tile> KPIs, <mj-card> space tiles, <mj-badge>, and FA6 Free Solid icons', async () => {
    configureSectionTestBed({ view: 'home' });
    setupProviders({
      rawSpaces: [
        { ID: SPACE_ACTIVE_ID, Name: 'Audit Committee', Description: 'Q4 governance', SpaceTypeID: TYPE_ID, OwnerID: USER_ID, InheritsMembership: true, StatusID: ACTIVE_STATUS_ID },
        { ID: SPACE_CLOSED_ID, Name: 'Legacy Deal', Description: 'Archived room', SpaceTypeID: TYPE_ID, OwnerID: USER_ID, InheritsMembership: true, StatusID: CLOSED_STATUS_ID, ClosedAt: '2026-01-01T00:00:00Z' },
      ],
      counts: { SharedFiles: 12, OpenTasks: 4, AwaitingApproval: 2 },
    });

    const fixture = TestBed.createComponent(CollaborationSectionResource);
    const comp = fixture.componentInstance;
    comp.Data = { Configuration: { tabId: 'tab-1', queryParams: { view: 'home' } } } as CollaborationSectionResource['Data'];
    fixture.detectChanges();
    await flushAsyncWork();
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('mj-surface.home-header')).not.toBeNull();
    expect(host.querySelector('mj-surface.home-header [mjSurfaceHeader]')).not.toBeNull();
    expect(host.querySelector('mj-surface.home-header [mjSurfaceBody]')).not.toBeNull();
    expect(host.querySelector('mj-surface.home-section')).not.toBeNull();

    const statTiles = Array.from(host.querySelectorAll('mj-stat-tile.stat-pill'));
    expect(statTiles).toHaveLength(5);
    expect(statTiles.map((el) => el.querySelector('.mj-metric-label')?.textContent?.trim())).toEqual([
      'Active Spaces',
      'Open Tasks',
      'Invitations Waiting',
      'Shared Files',
      'My Pins',
    ]);
    expect(statTiles.map((el) => el.querySelector('.mj-metric-value')?.textContent?.trim())).toEqual([
      '1',
      '4',
      '2',
      '12',
      '0',
    ]);
    expect(statTiles[2]?.getAttribute('style')).toContain('--mj-' + 'tone-warning-text');

    expect(host.querySelector('mj-badge.section-badge')?.textContent?.trim()).toBe('2 spaces');
    const spaceCards = Array.from(host.querySelectorAll('mj-card.space-directory-card'));
    expect(spaceCards).toHaveLength(2);
    expect(spaceCards[0]?.querySelector('[mjCardHeader]')).not.toBeNull();
    expect(spaceCards[0]?.querySelector('[mjCardBody]')).not.toBeNull();
    expect(spaceCards[0]?.querySelector('[mjCardFooter]')).not.toBeNull();
    expect(spaceCards[0]?.querySelector('mj-badge.space-type-badge')?.textContent?.trim()).toBe('Board');
    expect(spaceCards[0]?.querySelector('[mjCardFooter] mj-badge')?.textContent?.trim()).toBe('Active');
    expect(spaceCards[1]?.classList.contains('closed')).toBe(true);
    expect(spaceCards[1]?.querySelector('i.fa-solid.fa-lock')).not.toBeNull();
    expect(spaceCards[1]?.querySelector('[mjCardFooter] mj-badge')?.textContent?.trim()).toBe('Closed');

    expect(host.querySelector('i.fa-solid.fa-shapes')).not.toBeNull();
    expect(host.querySelector('i.fa-solid.fa-layer-group')).not.toBeNull();
    expect(host.querySelector('i.fa-solid.fa-magnifying-glass')).not.toBeNull();
    expect(host.querySelector('i.fa-solid.fa-arrow-right')).not.toBeNull();

    const openSpy = vi.spyOn(comp, 'onSpaceOpenRequested').mockImplementation(async () => {});
    (spaceCards[0] as HTMLElement).click();
    expect(openSpy).toHaveBeenCalledWith(SPACE_ACTIVE_ID);

    expect(statTiles[0]?.getAttribute('role')).toBe('button');
    expect(statTiles[0]?.getAttribute('tabindex')).toBe('0');
    const spacesSpy = vi.spyOn(comp, 'onHomeSpacesRequested').mockImplementation(() => {});
    (statTiles[0] as HTMLElement).click();
    expect(spacesSpy).toHaveBeenCalledTimes(1);

    const listSpy = vi.spyOn(comp, 'onHomeListRequested').mockImplementation(() => {});
    (statTiles[1] as HTMLElement).click();
    expect(listSpy).toHaveBeenCalledWith('tasks');
    (statTiles[2] as HTMLElement).click();
    expect(listSpy).toHaveBeenCalledWith('approvals');
    (statTiles[4] as HTMLElement).click();
    expect(listSpy).toHaveBeenCalledWith('pins');

    const navSpy = vi.spyOn(comp, 'onNavSelectRequested').mockImplementation(() => {});
    (statTiles[3] as HTMLElement).click();
    expect(navSpy).toHaveBeenCalledWith('files');

    expect(host.querySelector('input.home-search-input')?.getAttribute('aria-label')).toBe('Search spaces');
  });

  it('renders empty spaces state and search-empty state cleanly on Home', async () => {
    configureSectionTestBed({ view: 'home' });
    setupProviders({
      rawSpaces: [{ ID: SPACE_ACTIVE_ID, Name: 'Audit Committee', SpaceTypeID: TYPE_ID, OwnerID: USER_ID, InheritsMembership: true, StatusID: ACTIVE_STATUS_ID }],
    });

    const fixture = TestBed.createComponent(CollaborationSectionResource);
    const comp = fixture.componentInstance;
    comp.Data = { Configuration: { tabId: 'tab-1', queryParams: { view: 'home' } } } as CollaborationSectionResource['Data'];
    fixture.detectChanges();
    await flushAsyncWork();
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    comp.spaceSearchQuery = 'nonexistent';
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    expect(host.querySelector('mj-badge.section-badge')?.textContent?.trim()).toBe('0 spaces');
    expect(host.querySelectorAll('mj-card.space-directory-card')).toHaveLength(0);
    expect(host.textContent).toContain('No spaces match');

    comp.spaceSearchQuery = '';
    comp.rawSpaces = [];
    comp.spaces = [];
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    expect(host.querySelector('mj-badge.section-badge')?.textContent?.trim()).toBe('0 spaces');
    expect(host.textContent).toContain('No spaces yet');
  });

  it('renders workspace load error inside <mj-surface> and <mj-card> with <mj-icon>, <mj-badge>, and retry button', async () => {
    configureSectionTestBed({ view: 'home' });
    setupProviders({ rawSpaces: [] });

    const fixture = TestBed.createComponent(CollaborationSectionResource);
    const comp = fixture.componentInstance;
    comp.Data = { Configuration: { tabId: 'tab-1', queryParams: { view: 'home' } } } as CollaborationSectionResource['Data'];
    fixture.detectChanges();
    await flushAsyncWork();

    comp.isLoading = false;
    comp.loadErrorMessage = 'Temporary network failure';
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('mj-surface.collab-error-surface')).not.toBeNull();
    expect(host.querySelector('mj-card.collab-error-state')).not.toBeNull();
    expect(host.querySelector('mj-card.collab-error-state [mjCardHeader]')).not.toBeNull();
    expect(host.querySelector('mj-card.collab-error-state [mjCardBody]')).not.toBeNull();
    expect(host.querySelector('mj-card.collab-error-state [mjCardFooter]')).not.toBeNull();
    expect(host.querySelector('mj-card.collab-error-state [mjCardHeader] mj-icon[data-icon-name="alert-triangle"]')).not.toBeNull();
    expect(host.querySelectorAll('mj-card.collab-error-state mj-icon[data-icon-name="alert-triangle"], mj-card.collab-error-state i.fa-triangle-exclamation')).toHaveLength(1);
    expect(host.querySelector('mj-card.collab-error-state mj-badge')?.textContent?.trim()).toBe('Workspace unavailable');
    expect(host.querySelector('mj-card.collab-error-state [mjCardFooter] i.fa-solid.fa-rotate-right')).not.toBeNull();
    expect(host.textContent).toContain('Temporary network failure');

    const retrySpy = vi.spyOn(comp, 'onRetryLoad').mockResolvedValue();
    const retryBtn = host.querySelector('mj-card.collab-error-state [mjCardFooter] button') as HTMLButtonElement | null;
    expect(retryBtn).not.toBeNull();
    retryBtn?.click();
    expect(retrySpy).toHaveBeenCalledTimes(1);
  });

  it('renders Inbox and My Tasks unlinked-person state using <mj-surface>, <mj-card>, <mj-icon>, and <mj-badge>', async () => {
    configureSectionTestBed({ view: 'inbox' });
    setupProviders({ rawSpaces: [{ ID: SPACE_ACTIVE_ID, Name: 'Audit Committee', SpaceTypeID: TYPE_ID, OwnerID: USER_ID, InheritsMembership: true }] });

    const fixture = TestBed.createComponent(CollaborationSectionResource);
    const comp = fixture.componentInstance;
    comp.Data = { Configuration: { tabId: 'tab-1', queryParams: { view: 'inbox' } } } as CollaborationSectionResource['Data'];
    fixture.detectChanges();
    await flushAsyncWork();
    comp.currentPersonId = null;
    comp.activeView = 'inbox';
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('mj-surface.section-view-header')).not.toBeNull();
    expect(host.querySelector('mj-card.inbox-content')).not.toBeNull();
    expect(host.querySelector('mj-surface.no-person-state')).not.toBeNull();
    expect(host.querySelectorAll('mj-surface.no-person-state .no-person-state-icon i')).toHaveLength(1);
    expect(host.querySelector('mj-surface.no-person-state i.fa-solid.fa-user-slash')).not.toBeNull();
    expect(host.querySelector('mj-surface.no-person-state mj-badge')?.textContent?.trim()).toBe('Profile Unlinked');
    expect(host.querySelector('mj-surface.no-person-state mj-badge mj-icon[data-icon-name="alert-triangle"]')).not.toBeNull();

    comp.activeView = 'tasks';
    comp.myTaskCount = 5;
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    expect(host.querySelector('mj-card.tasks-content')).not.toBeNull();
    expect(host.querySelector('mj-surface.section-view-header mj-badge')?.textContent?.trim()).toBe('5 assigned');

    comp.activeView = 'files';
    comp.librarySharedCount = 12;
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    expect(host.querySelector('mj-card.files-content')).not.toBeNull();
    expect(host.querySelector('mj-surface.section-view-header mj-badge')?.textContent?.trim()).toBe('12 shared');
  });

  it('renders Settings configuration card with <mj-card> and <mj-row> slots for Grants, Anchors, and DataReach', async () => {
    configureSectionTestBed({ view: 'space', space: SPACE_ACTIVE_ID, tab: 'settings' });
    const openEntitySpy = vi.fn();
    const sharedStub = Object.create(SharedService.prototype) as SharedService;
    sharedStub.OpenEntityRecord = openEntitySpy;
    vi.spyOn(SharedService, 'Instance', 'get').mockReturnValue(sharedStub);
    setupProviders({
      rawSpaces: [{ ID: SPACE_ACTIVE_ID, Name: 'Audit Committee', SpaceTypeID: TYPE_ID, OwnerID: USER_ID, InheritsMembership: true, StatusID: ACTIVE_STATUS_ID }],
      configGrants: [
        { GrantID: 'grant-1', Kind: 'View', TargetRecordID: 'view-1', Label: 'Active Decisions', Band: 'Shared', Level: 'Space' },
      ],
      anchors: [
        { ID: 'anchor-1', Role: 'Engagement', Entity: 'Engagement', EntityID: 'ent-1', RecordID: 'rec-1', IsPrimary: true },
      ],
      dataReach: [
        { Entity: 'MJ_BizApps_Common: People', Path: 'MemberID', AnchorRole: 'Engagement', Band: 'Shared', Fields: ['Name', 'Email'] },
      ],
    });

    const fixture = TestBed.createComponent(CollaborationSectionResource);
    const comp = fixture.componentInstance;
    comp.Data = { Configuration: { tabId: 'tab-1', queryParams: { view: 'space', space: SPACE_ACTIVE_ID, tab: 'settings' } } } as CollaborationSectionResource['Data'];
    fixture.detectChanges();
    await flushAsyncWork();
    comp['changeDetector'].markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const configCard = host.querySelector('mj-card.config-card');
    expect(configCard).not.toBeNull();
    expect(configCard?.querySelector('[mjCardHeader] mj-badge')?.textContent?.trim()).toBe('3 rules');

    const rows = Array.from(configCard?.querySelectorAll('mj-row.config-row') ?? []);
    expect(rows).toHaveLength(3);
    expect(rows[0]?.querySelector('[mjRowLeading] mj-badge')?.textContent?.trim()).toBe('View');
    expect(rows[0]?.querySelector('[mjRowContent]')?.textContent).toContain('Active Decisions');
    expect(rows[0]?.querySelector('[mjRowTrailing] i.fa-solid.fa-arrow-up-right-from-square')).not.toBeNull();
    expect(rows[1]?.querySelector('[mjRowLeading] mj-badge')?.textContent?.trim()).toBe('Engagement');
    expect(rows[2]?.querySelector('[mjRowLeading] mj-badge')?.textContent?.trim()).toBe('Shared');
    expect(rows[2]?.querySelector('[mjRowContent]')?.textContent).toContain('2 fields');

    (rows[0] as HTMLElement).click();
    expect(openEntitySpy).toHaveBeenCalledTimes(1);
    expect(openEntitySpy).toHaveBeenNthCalledWith(1, 'MJ_BizApps_Collaboration: Space Grants', expect.anything());

    (rows[1] as HTMLElement).click();
    expect(openEntitySpy).toHaveBeenCalledTimes(2);
    expect(openEntitySpy).toHaveBeenNthCalledWith(2, 'MJ_BizApps_Collaboration: Space Anchors', expect.anything());

    expect(rows[2]?.getAttribute('role')).toBeNull();
    expect(rows[2]?.getAttribute('tabindex')).toBeNull();
    (rows[2] as HTMLElement).click();
    expect(openEntitySpy).toHaveBeenCalledTimes(2);
  });

  it('enforces zero raw color literals, zero any/unknown/.Get()/.Set()/localStorage, and keeps generated entity forms untouched', () => {
    const sectionSrc = readFileSync(resolve(here, 'collaboration-section.component.ts'), 'utf8');
    const strictTypePattern = new RegExp(
      ':\\s*a' + 'ny\\b|\\bas\\s+a' + 'ny\\b|<a' + 'ny>|:\\s*unk' + 'nown\\b|\\bas\\s+unk' + 'nown\\b|<unk' + 'nown>',
    );
    expect(sectionSrc).toContain("from '@memberjunction/ui-primitives-core/angular'");
    expect(sectionSrc).not.toMatch(strictTypePattern);
    expect(sectionSrc).not.toMatch(/\.(?:Get|Set)\s*\(\s*['"`]/);
    expect(sectionSrc).not.toContain('localStorage');

    // Verify component styles and template use semantic --mj-* tokens without raw hex/rgb/hsl literals
    const stylesStart = sectionSrc.indexOf('styles: [`');
    const tplStart = sectionSrc.indexOf('template: `');
    const tplEnd = sectionSrc.indexOf('\n    `,\n})');
    expect(stylesStart).toBeGreaterThan(-1);
    expect(tplStart).toBeGreaterThan(stylesStart);
    expect(tplEnd).toBeGreaterThan(tplStart);
    const stylesSection = sectionSrc.slice(stylesStart, tplStart);
    const templateSection = sectionSrc.slice(tplStart, tplEnd);
    expect(stylesSection.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
    expect(templateSection.match(RAW_COLOR_PATTERN) ?? []).toEqual([]);
  });
});

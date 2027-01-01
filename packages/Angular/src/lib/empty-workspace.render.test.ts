// @vitest-environment jsdom
import '@angular/compiler';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { BehaviorSubject, Subject } from 'rxjs';
import { EntityFieldInfo, EntityInfo, UserInfo } from '@memberjunction/core';
import { FormResolverService } from '@memberjunction/ng-base-forms';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    mjBizAppsCollaborationSpaceRoleTypeEntity,
    mjBizAppsCollaborationSpaceTypeEntity,
} from '@mj-biz-apps/collaboration-entities';
import { CollaborationEngineBase } from '@mj-biz-apps/collaboration-engine-base';
import {
    CollabNewConversationDialogComponent,
    CollabSpaceChatComponent,
    CollabSpaceDataComponent,
    CollabSpaceNotesComponent,
    CollabSpacePeopleComponent,
    CollabPinnedStripComponent,
    CollabShareCheckDialogComponent,
    CollabUploadDialogComponent,
} from '@mj-biz-apps/collaboration-ng-widgets';
import { TaskEditPanelComponent } from '@mj-biz-apps/tasks-ng';
import { MJReactModule } from '@memberjunction/ng-react';
import { CollaborationSectionResource } from './collaboration-section.component.ts';
import { SpaceDetailsViewComponent } from './space-details-view.component.ts';

const USER_ID = '44444444-4444-4444-8444-444444444444';
const TYPE_ID = '22222222-2222-4222-8222-222222222222';
const ROLE_ID = '55555555-5555-4555-8555-555555555555';

const SPACES = 'MJ_BizApps_Collaboration: Spaces';
const MEMBERS = 'MJ_BizApps_Collaboration: Space Members';
const SPACE_TYPES = 'MJ_BizApps_Collaboration: Space Types';
const ROLE_TYPES = 'MJ_BizApps_Collaboration: Space Role Types';

beforeAll(() => {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    const dialogProto = HTMLDialogElement.prototype;
    if (typeof dialogProto.showModal !== 'function') {
        dialogProto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
        dialogProto.close = function (this: HTMLDialogElement) {
            if (!this.hasAttribute('open')) return;
            this.removeAttribute('open');
            this.dispatchEvent(new Event('close'));
        };
    }
});

interface EmptyWorld {
    mayAdministerSpaces: boolean;
    canCreateSpaces: boolean;
    canCreateMembers: boolean;
    canCreateTypes: boolean;
    canCreateRoles: boolean;
    activeType: boolean;
    ownerRole: 'ready' | 'missing' | 'not-owner';
    seats: ReadonlyArray<{ Space: string; Status: string }>;
}

const providerCleanups: Array<() => void> = [];

afterEach(() => {
    while (providerCleanups.length > 0) providerCleanups.pop()?.();
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function entityInfo(id: string, name: string, fields: readonly string[]): EntityInfo {
    const info = new EntityInfo({
        ID: id,
        Name: name,
        SchemaName: '__mj_BizAppsCollaboration',
        BaseView: 'vwEntity',
        BaseTable: 'Entity',
        AllowCreateAPI: true,
        AllowUpdateAPI: true,
    });
    for (const fieldName of fields) {
        const type = fieldName.startsWith('Is') ? 'bit' : fieldName === 'DisplayRank' ? 'int' : 'nvarchar';
        info.Fields.push(new EntityFieldInfo({
            Name: fieldName,
            DisplayName: fieldName,
            Type: type,
            IsPrimaryKey: fieldName === 'ID',
            AllowsNull: fieldName !== 'ID',
            AllowUpdateAPI: fieldName !== 'ID',
        }));
    }
    return info;
}

function permissionEntity(id: string, canCreate: boolean): { ID: string; GetUserPermisions: () => { CanCreate: boolean } } {
    return { ID: id, GetUserPermisions: () => ({ CanCreate: canCreate }) };
}

function mount(world: EmptyWorld): ReturnType<typeof TestBed.createComponent<CollaborationSectionResource>> {
    const navStub = {
        AppManager: {
            GetActiveApp: () => ({ Name: 'Collaboration' }),
            ActiveApp: new BehaviorSubject<{ Name: string } | null>({ Name: 'Collaboration' }).asObservable(),
        },
        QueryParamChanged$: new Subject(),
        ObserveTabQueryParams: () => new BehaviorSubject({}),
        IsTabShowingResource: () => true,
        GetTabQueryParams: () => ({}),
        SetAgentContext: vi.fn(),
        UpdateTabQueryParams: vi.fn(),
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
                SpaceDetailsViewComponent,
                CollabSpaceChatComponent,
                CollabSpacePeopleComponent,
                CollabSpaceNotesComponent,
                CollabPinnedStripComponent,
                CollabSpaceDataComponent,
                CollabNewConversationDialogComponent,
                CollabUploadDialogComponent,
                CollabShareCheckDialogComponent,
                TaskEditPanelComponent,
                MJReactModule,
            ],
        },
        add: { schemas: [NO_ERRORS_SCHEMA] },
    });

    const currentUser = new UserInfo(undefined, { ID: USER_ID, Name: 'Ada Owner', Type: 'Owner', UserRoles: [] });
    const providerStub = {
        CurrentUser: currentUser,
        Authorizations: [],
        AuthorizationRoles: [],
        EntityByName: (name: string) => {
            if (name === SPACES) return permissionEntity('entity-spaces', world.canCreateSpaces);
            if (name === MEMBERS) return permissionEntity('entity-members', world.canCreateMembers);
            if (name === SPACE_TYPES) return permissionEntity('entity-types', world.canCreateTypes);
            if (name === ROLE_TYPES) return permissionEntity('entity-roles', world.canCreateRoles);
            return undefined;
        },
        RunView: async (params: { EntityName: string }) => {
            if (params.EntityName === SPACES) return { Success: true, Results: [] };
            if (params.EntityName === MEMBERS) return { Success: true, Results: world.seats };
            return { Success: true, Results: [] };
        },
        RunViews: async () => [],
        ExecuteGQL: async () => ({}),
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

    const spaceType = new mjBizAppsCollaborationSpaceTypeEntity(entityInfo('entity-type-row', SPACE_TYPES, [
        'ID', 'Code', 'Name', 'Description', 'IconClass', 'Color', 'DisplayRank', 'IsActive',
    ]));
    spaceType.ID = TYPE_ID;
    spaceType.Code = 'general';
    spaceType.Name = 'General';
    spaceType.Description = 'A general space';
    spaceType.IconClass = 'fa-solid fa-compass';
    spaceType.Color = '';
    spaceType.DisplayRank = 1;
    spaceType.IsActive = world.activeType;

    const owner = new mjBizAppsCollaborationSpaceRoleTypeEntity(entityInfo('entity-role-row', ROLE_TYPES, [
        'ID', 'Code', 'Name', 'IsOwnerRole', 'IsActive',
    ]));
    owner.ID = ROLE_ID;
    owner.Code = 'owner';
    owner.Name = 'Owner';
    owner.IsOwnerRole = world.ownerRole === 'ready';
    owner.IsActive = true;

    vi.spyOn(CollaborationEngineBase.Instance, 'Config').mockResolvedValue();
    vi.spyOn(CollaborationEngineBase.Instance, 'SpaceTypes', 'get').mockReturnValue([spaceType]);
    vi.spyOn(CollaborationEngineBase.Instance, 'SpaceTypeById').mockReturnValue(undefined);
    vi.spyOn(CollaborationEngineBase.Instance, 'SpaceRoleTypeByCode').mockImplementation((code) => {
        if (code !== 'owner' || world.ownerRole === 'missing') return undefined;
        return owner;
    });
    vi.spyOn(CollaborationEngineBase.Instance, 'UserMayAdministerSpaces').mockReturnValue(world.mayAdministerSpaces);

    const fixture = TestBed.createComponent(CollaborationSectionResource);
    fixture.componentInstance.Data = { Configuration: { tabId: 'tab-1', queryParams: {} } } as CollaborationSectionResource['Data'];
    return fixture;
}

async function settle(fixture: ReturnType<typeof mount>): Promise<HTMLElement> {
    fixture.detectChanges();
    for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
}

const readyWorld: EmptyWorld = {
    mayAdministerSpaces: true,
    canCreateSpaces: true,
    canCreateMembers: true,
    canCreateTypes: false,
    canCreateRoles: false,
    activeType: true,
    ownerRole: 'ready',
    seats: [],
};

describe('an empty Collaboration workspace', () => {
    it('offers Create space, and opens the New space dialog, when this person can finish setup', async () => {
        const fixture = mount(readyWorld);
        const host = await settle(fixture);

        expect(host.textContent).not.toContain('Access Restricted');
        expect(host.querySelector('[data-testid="collab-first-run"]')).not.toBeNull();
        expect(host.querySelector('[data-testid="first-run-check-administer-spaces"]')?.getAttribute('data-ready')).toBe('true');
        expect(host.querySelector('[data-testid="first-run-blocked"]')).toBeNull();

        const create = host.querySelector<HTMLButtonElement>('[data-testid="first-run-create-space"]');
        expect(create?.textContent).toContain('Create space');
        create?.click();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const dialog = host.querySelector('dialog');
        expect(dialog).not.toBeNull();
        const titleId = dialog?.getAttribute('aria-labelledby') ?? '';
        expect(titleId.length).toBeGreaterThan(0);
        expect(document.getElementById(titleId)?.textContent).toContain('New space');
        expect(host.querySelector('label[for="ns-n"]')?.textContent).toContain('Name');
        expect(host.querySelector('[data-testid="new-space-name"]')).not.toBeNull();
        expect(host.querySelector('[data-testid="new-space-create"]')).not.toBeNull();

        const gate = getComputedStyle(host.querySelector('[data-testid="collab-first-run"]') as Element);
        expect(gate.display).toBe('flex');
        expect(gate.flexDirection).toBe('column');
        expect(gate.alignItems).toBe('center');
        expect(gate.justifyContent).toBe('center');
        expect(gate.alignSelf).toBe('stretch');
        const section = getComputedStyle(host);
        expect(section.display).toBe('flex');
        expect(section.alignSelf).toBe('stretch');
        expect(section.flexGrow).toBe('1');
    });

    it('shows Access Restricted when this person cannot create a space', async () => {
        const host = await settle(mount({
            ...readyWorld,
            mayAdministerSpaces: false,
            canCreateSpaces: false,
            canCreateMembers: false,
        }));

        expect(host.querySelector('[data-testid="collab-first-run"]')).toBeNull();
        expect(host.querySelector('mjc-no-access')).not.toBeNull();
        expect(host.textContent).toContain('Access Restricted');
        expect(host.textContent).toContain('Ask a member of the space to invite your account. Signing in is not the same thing as being on the roster.');

        const gate = getComputedStyle(host.querySelector('[data-testid="collab-lockout"]') as Element);
        expect(gate.display).toBe('flex');
        expect(gate.alignItems).toBe('center');
        expect(gate.justifyContent).toBe('center');
        expect(gate.alignSelf).toBe('stretch');
        const noAccess = getComputedStyle(host.querySelector('mjc-no-access') as Element);
        expect(noAccess.display).toBe('flex');
        expect(noAccess.alignItems).toBe('center');
        expect(noAccess.justifyContent).toBe('center');
        expect(noAccess.alignSelf).toBe('stretch');
    });

    it('lists what is missing when the tables are writable and Administer Spaces is not', async () => {
        const host = await settle(mount({
            ...readyWorld,
            mayAdministerSpaces: false,
            canCreateSpaces: true,
            canCreateMembers: true,
        }));

        expect(host.textContent).not.toContain('Access Restricted');
        expect(host.querySelector('[data-testid="collab-first-run"]')).not.toBeNull();
        expect(host.querySelector('[data-testid="first-run-create-space"]')).toBeNull();
        expect(host.querySelector('[data-testid="first-run-blocked"]')?.textContent).toContain('every check is ready');
        const administer = host.querySelector('[data-testid="first-run-check-administer-spaces"]');
        expect(administer?.getAttribute('data-ready')).toBe('false');
        expect(administer?.textContent).toContain('Administer Spaces');
        expect(host.querySelector('[data-testid="first-run-check-create-spaces"]')?.getAttribute('data-ready')).toBe('true');
        expect(host.querySelector('[data-testid="first-run-check-create-members"]')?.getAttribute('data-ready')).toBe('true');
    });

    it('keeps an invited person on the lockout message even when they could create a space', async () => {
        const host = await settle(mount({
            ...readyWorld,
            seats: [{ Space: 'Audit Committee', Status: ' Invited ' }],
        }));

        expect(host.querySelector('[data-testid="collab-first-run"]')).toBeNull();
        expect(host.textContent).toContain('Access Restricted');
        expect(host.textContent).toContain("Your invite to Audit Committee is waiting for an owner's approval.");
    });
});

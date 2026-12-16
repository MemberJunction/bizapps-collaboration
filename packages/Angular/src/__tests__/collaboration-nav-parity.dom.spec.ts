/**
 * SPDX-License-Identifier: BUSL-1.1
 *
 * DOM unit tests verifying Collaboration application navigation parity between
 * `metadata/applications/.applications.json` (`DefaultNavItems`) and rendered
 * Collaboration Angular shell components.
 */
// @vitest-environment jsdom
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { MJGlobal } from '@memberjunction/global';
import { BaseResourceComponent } from '@memberjunction/ng-shared';
import { CollabSpaceRailComponent } from '@mj-biz-apps/collaboration-ng-widgets';
import { CollaborationSectionResource } from '../lib/collaboration-section.component.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');

interface DefaultNavItem {
    Label: string;
    Icon: string;
    ResourceType: string;
    DriverClass: string;
    isDefault?: boolean;
}

interface ApplicationMetadataEntry {
    primaryKey: { ID: string };
    fields: {
        Name: string;
        Color?: string;
        NavigationStyle?: string;
        DefaultNavItems: string;
    };
}

beforeAll(() => {
    const testBed = getTestBed();
    if (!testBed.platform) {
        testBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    }
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('Collaboration application navigation DOM & metadata parity', () => {
    it('renders Collaboration navigation rail items in jsdom matching DefaultNavItems metadata configuration', async () => {
        const apps = JSON.parse(
            readFileSync(resolve(repoRoot, 'metadata/applications/.applications.json'), 'utf8'),
        ) as ApplicationMetadataEntry[];
        expect(apps).toHaveLength(1);
        expect(apps[0].primaryKey.ID).toBeTruthy();
        expect(apps[0].fields.NavigationStyle).toBe('App Switcher');
        expect(apps[0].fields.Color).toMatch(/^#[0-9a-fA-F]{6}$/);

        void CollaborationSectionResource;

        const navItems = JSON.parse(apps[0].fields.DefaultNavItems) as DefaultNavItem[];
        expect(navItems.length).toBeGreaterThan(0);
        expect(navItems.filter((item) => item.isDefault === true)).toHaveLength(1);
        const sectionSrc = readFileSync(
            resolve(repoRoot, 'packages/Angular/src/lib/collaboration-section.component.ts'),
            'utf8',
        );
        for (const item of navItems) {
            expect(item.ResourceType).toBe('Custom');
            expect(sectionSrc).toContain(`@RegisterClass(BaseResourceComponent, '${item.DriverClass}')`);
            const reg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, item.DriverClass);
            expect(reg, `DriverClass "${item.DriverClass}" must be registered in ClassFactory`).toBeDefined();
        }

        await TestBed.configureTestingModule({
            imports: [CollabSpaceRailComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(CollabSpaceRailComponent);
        const component = fixture.componentInstance;
        component.Mode = 'home';
        component.ActiveNav = 'home';
        component.InboxCount = 3;
        component.MyTaskCount = 5;
        component.CanCreateSpace = true;
        component.Spaces = [
            {
                id: '11111111-1111-4111-8111-111111111111',
                name: 'More Cheese Advisory',
                iconClass: 'fa-solid fa-briefcase',
                band: 'Shared',
                hasUnread: true,
                children: [],
            },
            {
                id: '22222222-2222-4222-8222-222222222222',
                name: 'Internal Steering Committee',
                iconClass: 'fa-solid fa-shield-halved',
                band: 'Team',
                hasUnread: false,
                children: [],
            },
        ];
        fixture.detectChanges();

        const hostEl = fixture.nativeElement as HTMLElement;
        const nav = hostEl.querySelector('nav.appnav');
        expect(nav).not.toBeNull();
        expect(nav?.getAttribute('aria-label')).toBe('Collaboration Navigation');

        const navButtons = Array.from(hostEl.querySelectorAll('.nav-item'));
        const labelsText = navButtons.map((b) => b.textContent ?? '').join(' | ');
        expect(labelsText).toContain('Home');
        expect(labelsText).toContain('Inbox');
        expect(labelsText).toContain('My tasks');
        expect(hostEl.textContent).toContain('More Cheese Advisory');
    });
});

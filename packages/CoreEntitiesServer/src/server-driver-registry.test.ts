import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MJGlobal } from '@memberjunction/global';
import type { mjBizAppsCollaborationSpaceTypeEntity } from '@mj-biz-apps/collaboration-entities';
import { BaseSpaceTypeServerDriver } from '../dist/base-space-type-server-driver.js';
import { ServerDriverRegistry } from '../dist/server-driver-registry.js';

class RegistryTestDriver extends BaseSpaceTypeServerDriver {}
MJGlobal.Instance.ClassFactory.Register(BaseSpaceTypeServerDriver, RegistryTestDriver, 'registry-test-driver');

const typeNaming = (driver: string | null, code = 'test-type'): mjBizAppsCollaborationSpaceTypeEntity =>
    ({ Code: code, Name: code, ID: 'type-1', ServerDriverClass: driver }) as unknown as mjBizAppsCollaborationSpaceTypeEntity;

describe('ServerDriverRegistry.GetDriverForType', () => {
    it('gives the default driver to a type that names none', () => {
        const registry = ServerDriverRegistry.Instance;
        for (const naming of [null, '', '   ']) {
            const driver = registry.GetDriverForType(typeNaming(naming));
            assert.equal(driver.constructor, BaseSpaceTypeServerDriver, `named "${naming}"`);
        }
    });

    it('resolves a registered driver by its key, and hands back the same instance next time', () => {
        const registry = ServerDriverRegistry.Instance;
        registry.ClearCache();
        const first = registry.GetDriverForType(typeNaming('registry-test-driver'));
        assert.ok(first instanceof RegistryTestDriver);
        assert.equal(registry.GetDriverForType(typeNaming('registry-test-driver')), first);
        registry.ClearCache();
        assert.notEqual(registry.GetDriverForType(typeNaming('registry-test-driver')), first, 'a cleared cache builds a new one');
    });

    it('refuses a type whose named driver is not registered, saying which type and which class', () => {
        const registry = ServerDriverRegistry.Instance;
        registry.ClearCache();
        assert.throws(
            () => registry.GetDriverForType(typeNaming('no-such-driver', 'orphan-type')),
            /"no-such-driver" is not registered.*"orphan-type"/,
        );
    });
});

describe('the Community type driver', () => {
    it('is registered under the key the shipped Community type names, so writes to communities resolve instead of failing closed', async () => {
        const { COMMUNITY_SPACE_SERVER_DRIVER, CommunitySpaceServerDriver } = await import('../dist/community-space-server-driver.js');
        assert.equal(COMMUNITY_SPACE_SERVER_DRIVER, 'CommunitySpaceServerDriver');
        const registry = ServerDriverRegistry.Instance;
        registry.ClearCache();
        const driver = registry.GetDriverForType(typeNaming(COMMUNITY_SPACE_SERVER_DRIVER, 'community'));
        assert.ok(driver instanceof CommunitySpaceServerDriver);
        assert.ok(driver instanceof BaseSpaceTypeServerDriver);
    });

    it('adds no rule of its own in v0.x: every hook answers as the base driver does', async () => {
        const { CommunitySpaceServerDriver } = await import('../dist/community-space-server-driver.js');
        const own = Object.getOwnPropertyNames(CommunitySpaceServerDriver.prototype).filter((name) => name !== 'constructor');
        assert.deepEqual(own, [], 'the community surface (self-serve join, listing) is deferred, and a driver may only narrow');
    });
});

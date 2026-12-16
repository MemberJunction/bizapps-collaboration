import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WellKnownUserSource, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import type { AppContext } from '@memberjunction/server';
import { CollaborationEngine } from '@mj-biz-apps/collaboration-core-entities-server';

const heldEnv = {
    DB_DATABASE: process.env.DB_DATABASE,
    DB_USERNAME: process.env.DB_USERNAME,
    DB_PASSWORD: process.env.DB_PASSWORD,
};
process.env.DB_DATABASE ??= 'unit_test_db';
process.env.DB_USERNAME ??= 'unit_test_user';
process.env.DB_PASSWORD ??= 'unit_test_placeholder';

const { CloseConsequenceResolver } = await import('../dist/close-consequence.resolver.js');

if (heldEnv.DB_DATABASE === undefined) delete process.env.DB_DATABASE;
if (heldEnv.DB_USERNAME === undefined) delete process.env.DB_USERNAME;
if (heldEnv.DB_PASSWORD === undefined) delete process.env.DB_PASSWORD;

const SPACE_ID = '44444444-4444-4444-8444-444444444444';
const CALLER_ID = '22222222-2222-4222-8222-222222222222';
const SYSTEM_ID = '11111111-1111-4111-8111-111111111111';

function buildContext(mockProvider: IMetadataProvider): AppContext {
    return {
        providers: [
            {
                provider: mockProvider,
                type: 'Read-Write',
                label: 'Primary',
            },
        ],
        userPayload: {},
    } as Partial<AppContext> as AppContext;
}

describe('CloseConsequenceResolver error handling', () => {
    const caller = { ID: CALLER_ID, Name: 'Bea', Email: 'bea@example.test', Type: 'User' } as Partial<UserInfo> as UserInfo;
    const systemUser = { ID: SYSTEM_ID, Name: 'System', Email: 'system@example.test', Type: 'Owner' } as Partial<UserInfo> as UserInfo;

    it('preserves explicit read-refusal message for LC3 without leaking internal details', async () => {
        const origGetSystemUser = WellKnownUserSource.Instance.GetSystemUser;
        WellKnownUserSource.Instance.GetSystemUser = async () => systemUser;
        try {
            const mockProvider = {
                async RunView() {
                    return { Success: true, Results: [] };
                },
            } as Partial<IMetadataProvider> as IMetadataProvider;
            const resolver = new CloseConsequenceResolver();
            resolver.GetUserFromPayload = () => caller;

            const result = await resolver.GetCloseConsequence(SPACE_ID, buildContext(mockProvider));
            assert.equal(result.Success, false);
            assert.match(result.ErrorMessage ?? '', /not one you can read/);
            assert.equal(result.KeeperName, undefined);
        } finally {
            WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
        }
    });

    it('preserves explicit close-permission refusal message for LC3', async () => {
        const origGetSystemUser = WellKnownUserSource.Instance.GetSystemUser;
        const origUserCanClose = CollaborationEngine.Instance.UserCanCloseSpace;
        WellKnownUserSource.Instance.GetSystemUser = async () => systemUser;
        CollaborationEngine.Instance.UserCanCloseSpace = async () => false;
        try {
            const mockProvider = {
                async RunView() {
                    return { Success: true, Results: [{ ID: SPACE_ID }] };
                },
            } as Partial<IMetadataProvider> as IMetadataProvider;
            const resolver = new CloseConsequenceResolver();
            resolver.GetUserFromPayload = () => caller;

            const result = await resolver.GetCloseConsequence(SPACE_ID, buildContext(mockProvider));
            assert.equal(result.Success, false);
            assert.match(result.ErrorMessage ?? '', /Only someone who may close/);
            assert.equal(result.KeeperName, undefined);
        } finally {
            WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
            CollaborationEngine.Instance.UserCanCloseSpace = origUserCanClose;
        }
    });

    it('sanitizes unexpected SQL/internal errors instead of reflecting raw messages', async () => {
        const origGetSystemUser = WellKnownUserSource.Instance.GetSystemUser;
        WellKnownUserSource.Instance.GetSystemUser = async () => {
            throw new Error('ODBC driver error: invalid object name __mj.InternalTable');
        };
        try {
            const mockProvider = {} as Partial<IMetadataProvider> as IMetadataProvider;
            const resolver = new CloseConsequenceResolver();
            resolver.GetUserFromPayload = () => caller;

            const result = await resolver.GetCloseConsequence(SPACE_ID, buildContext(mockProvider));
            assert.equal(result.Success, false);
            assert.equal(result.ErrorMessage, 'Unable to resolve close consequences.');
        } finally {
            WellKnownUserSource.Instance.GetSystemUser = origGetSystemUser;
        }
    });

    it('returns static invalid-id message without reflecting untrusted input', async () => {
        const mockProvider = {} as Partial<IMetadataProvider> as IMetadataProvider;
        const resolver = new CloseConsequenceResolver();
        resolver.GetUserFromPayload = () => caller;

        const result = await resolver.GetCloseConsequence("x'; DROP TABLE Space;--", buildContext(mockProvider));
        assert.equal(result.Success, false);
        assert.equal(result.ErrorMessage, 'That is not a valid space id.');
    });
});

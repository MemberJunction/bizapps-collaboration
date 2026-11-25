/**
 * The GraphQL resolver for `MJ_BizApps_Collaboration: Space Agent Source Receipts`, hand-written over the generated one.
 *
 * A receipt says which space material an agent's answer drew on, so reading one is a reach question, not only a row filter: the
 * single-record query reads it through `loadSpaceAgentSourceReceiptById`, which refuses a receipt whose space the caller no longer
 * reaches or whose source moved or was revoked. Every query and mutation first installs `ensurePostgresReceiptContextHook` on the
 * provider, so PostgreSQL's row-level security sees the caller. These used to be hand edits inside the generated file, which every
 * CodeGen run erased; the entity's `CustomResolverAPI` flag (metadata/entities/.space-agent-source-receipt-resolver.json) makes
 * CodeGen emit the class as `mjBizAppsCollaborationSpaceAgentSourceReceiptResolverBase`, and this class extends it.
 *
 * How the override works with type-graphql: the generated class keeps its decorators. This subclass carries `@Resolver` and redeclares
 * the same method names without decorators, so the schema has each field once (the generated one's arguments and return type), and
 * type-graphql moves every handler of a resolver's superclass onto the subclass (`buildExtendedResolversMetadata`) and calls the
 * method on an instance of the subclass (`targetInstance[methodName]`), which is the override here. Nothing is registered twice.
 *
 * Until CodeGen has run with the flag, the generated file exports the class as `mjBizAppsCollaborationSpaceAgentSourceReceiptResolver`;
 * after, as `...ResolverBase`. The base is picked from the generated module by either name, so this file compiles and runs against
 * both; once the regenerated file is in, the lookup can become a plain import of `...ResolverBase`.
 */
import {
    type AppContext,
    DeleteOptionsInput,
    GetReadOnlyProvider,
    GetReadWriteProvider,
    type PubSubEngine,
    Resolver,
    ResolverBase,
    RunDynamicViewInput,
    RunViewByIDInput,
    RunViewByNameInput,
} from '@memberjunction/server';
import { CompositeKey } from '@memberjunction/core';
import { ensurePostgresReceiptContextHook, loadSpaceAgentSourceReceiptById } from '@mj-biz-apps/collaboration-core-entities-server';
import * as generatedSchema from './generated/graphql-schemas/__mj_BizAppsCollaboration.js';
import {
    CreatemjBizAppsCollaborationSpaceAgentSourceReceiptInput,
    mjBizAppsCollaborationSpaceAgentSourceReceipt_,
    UpdatemjBizAppsCollaborationSpaceAgentSourceReceiptInput,
} from './generated/graphql-schemas/__mj_BizAppsCollaboration.js';

const ENTITY = 'MJ_BizApps_Collaboration: Space Agent Source Receipts';

/** A resolver class with a no-argument constructor, as type-graphql builds them. */
type ResolverClass = new () => ResolverBase;

function isResolverClass(candidate: unknown): candidate is ResolverClass {
    return typeof candidate === 'function' && candidate.prototype instanceof ResolverBase;
}

/** The generated receipt resolver: `...ResolverBase` once CodeGen honours `CustomResolverAPI`, `...Resolver` before. */
function generatedReceiptResolver(): ResolverClass {
    const exported: Readonly<Record<string, unknown>> = generatedSchema;
    const candidate = exported['mjBizAppsCollaborationSpaceAgentSourceReceiptResolverBase'] ?? exported['mjBizAppsCollaborationSpaceAgentSourceReceiptResolver'];
    if (!isResolverClass(candidate)) {
        throw new Error('The generated Space Agent Source Receipt resolver is missing from the generated GraphQL schema.');
    }
    return candidate;
}

@Resolver(mjBizAppsCollaborationSpaceAgentSourceReceipt_)
export class SpaceAgentSourceReceiptResolver extends generatedReceiptResolver() {
    async RunmjBizAppsCollaborationSpaceAgentSourceReceiptViewByID(input: RunViewByIDInput, { providers, userPayload }: AppContext, pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        ensurePostgresReceiptContextHook(provider);
        return this.RunViewByIDGeneric(input, provider, userPayload, pubSub);
    }

    async RunmjBizAppsCollaborationSpaceAgentSourceReceiptViewByName(input: RunViewByNameInput, { providers, userPayload }: AppContext, pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        ensurePostgresReceiptContextHook(provider);
        return this.RunViewByNameGeneric(input, provider, userPayload, pubSub);
    }

    async RunmjBizAppsCollaborationSpaceAgentSourceReceiptDynamicView(input: RunDynamicViewInput, { providers, userPayload }: AppContext, pubSub: PubSubEngine) {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        ensurePostgresReceiptContextHook(provider);
        input.EntityName = ENTITY;
        return this.RunDynamicViewGeneric(input, provider, userPayload, pubSub);
    }

    /** One receipt, read through the reach check: null when the caller no longer reaches its space, or its source moved or was revoked. */
    async mjBizAppsCollaborationSpaceAgentSourceReceipt(ID: string, { userPayload, providers }: AppContext, _pubSub: PubSubEngine): Promise<mjBizAppsCollaborationSpaceAgentSourceReceipt_ | null> {
        const provider = GetReadOnlyProvider(providers, { allowFallbackToReadWrite: true });
        ensurePostgresReceiptContextHook(provider);
        this.CheckUserReadPermissions(ENTITY, userPayload, provider);
        const contextUser = this.GetUserFromPayload(userPayload);
        if (!contextUser) return null;
        const loaded = await loadSpaceAgentSourceReceiptById({ provider, user: contextUser, receiptId: ID });
        if (!loaded.ok || !loaded.receipt) return null;
        const mapped: mjBizAppsCollaborationSpaceAgentSourceReceipt_ | null = await this.MapFieldNamesToCodeNames(ENTITY, loaded.receipt.GetAll(), contextUser, provider);
        return mapped;
    }

    async CreatemjBizAppsCollaborationSpaceAgentSourceReceipt(input: CreatemjBizAppsCollaborationSpaceAgentSourceReceiptInput, { providers, userPayload }: AppContext, pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        ensurePostgresReceiptContextHook(provider);
        return this.CreateRecord(ENTITY, input, provider, userPayload, pubSub);
    }

    async UpdatemjBizAppsCollaborationSpaceAgentSourceReceipt(input: UpdatemjBizAppsCollaborationSpaceAgentSourceReceiptInput, { providers, userPayload }: AppContext, pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        ensurePostgresReceiptContextHook(provider);
        return this.UpdateRecord(ENTITY, input, provider, userPayload, pubSub);
    }

    async DeletemjBizAppsCollaborationSpaceAgentSourceReceipt(ID: string, options: DeleteOptionsInput, { providers, userPayload }: AppContext, pubSub: PubSubEngine) {
        const provider = GetReadWriteProvider(providers);
        ensurePostgresReceiptContextHook(provider);
        return this.DeleteRecord(ENTITY, new CompositeKey([{ FieldName: 'ID', Value: ID }]), options, provider, userPayload, pubSub);
    }
}

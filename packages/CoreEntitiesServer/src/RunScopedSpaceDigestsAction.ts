/**
 * `Collaboration: Run Scoped Space Digests` MJ Action (`@RegisterClass(BaseAction, ...)`).
 *
 * Bridges MJ Scheduled Jobs (`ActionScheduledJobDriver`) and automated workflows
 * to `CollaborationEngine.Instance.RunScopedSpaceDigests(...)`, extracting typed
 * parameters (`Cadence`, `SpaceID`, `DryRun`, `ForceWindow`) and returning structured
 * output parameters (`DeliveredCount`, `SkippedCount`, `CheckpointsAdvancedCount`).
 */
import { BaseAction } from '@memberjunction/actions';
import {
    type ActionParam,
    type ActionResultSimple,
    type RunActionParams,
} from '@memberjunction/actions-base';
import { type IMetadataProvider, Metadata } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import {
    isSpaceDigestCadence,
    normalizeNoticeUuid,
    type SpaceDigestCadence,
} from '@mj-biz-apps/collaboration-core';
import { CollaborationEngine } from './CollaborationEngine.js';

/** Registered `MJ: Actions` name for the Collaboration scoped space digest action. */
export const RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME = 'Collaboration: Run Scoped Space Digests';

function findInputParam(params: readonly ActionParam[], name: string): ActionParam | undefined {
    const target = name.trim().toLowerCase();
    return params.find(
        (p) => (p.Type === 'Input' || p.Type === 'Both') && p.Name.trim().toLowerCase() === target,
    );
}

function extractOptionalString(params: readonly ActionParam[], name: string): string | null {
    const raw = findInputParam(params, name)?.Value;
    if (raw === null || raw === undefined) return null;
    const str = String(raw).trim();
    return str === '' ? null : str;
}

type ParsedOptionalBoolean =
    | { ok: true; value: boolean | undefined }
    | { ok: false; raw: string };

function parseOptionalBoolean(params: readonly ActionParam[], name: string): ParsedOptionalBoolean {
    const raw = findInputParam(params, name)?.Value;
    if (raw === null || raw === undefined) return { ok: true, value: undefined };
    if (typeof raw === 'boolean') return { ok: true, value: raw };
    const trimmed = String(raw).trim();
    if (trimmed === '') return { ok: true, value: undefined };
    const normalized = trimmed.toLowerCase();
    if (normalized === 'true' || normalized === '1') return { ok: true, value: true };
    if (normalized === 'false' || normalized === '0') return { ok: true, value: false };
    return { ok: false, raw: trimmed };
}

function setOutputParam(params: ActionParam[], name: string, value: number): void {
    const target = name.trim().toLowerCase();
    const existing = params.find((p) => p.Name.trim().toLowerCase() === target);
    if (existing) {
        existing.Value = value;
        return;
    }
    params.push({ Name: name, Type: 'Output', Value: value });
}

/**
 * Executes reach-verified Collaboration space digests for subscribed members
 * at the requested cadence (`Daily`, `Weekly`, `Immediate`, or `Custom`).
 */
@RegisterClass(BaseAction, RUN_SCOPED_SPACE_DIGESTS_ACTION_NAME)
export class RunScopedSpaceDigestsAction extends BaseAction {
    protected async InternalRunAction(params: RunActionParams): Promise<ActionResultSimple> {
        if (!params.ContextUser) {
            return {
                Success: false,
                ResultCode: 'UNAUTHORIZED',
                Message: 'Run scoped space digests requires an authenticated ContextUser.',
            };
        }

        const provider: IMetadataProvider = params.Provider ?? Metadata.Provider;
        const userType = (params.ContextUser.Type ?? '').trim().toLowerCase();
        const isSpaceAdmin =
            userType === 'owner' ||
            CollaborationEngine.Instance.UserMayAccessEverySpace(params.ContextUser, provider) ||
            CollaborationEngine.Instance.UserMayAdministerEveryOrganization(params.ContextUser, provider);
        if (!isSpaceAdmin) {
            return {
                Success: false,
                ResultCode: 'UNAUTHORIZED',
                Message: 'Run scoped space digests requires an Owner, Access Every Space, or Administer Spaces of Every Organization caller.',
            };
        }

        const rawCadence = extractOptionalString(params.Params, 'Cadence');
        let cadence: SpaceDigestCadence = 'Daily';
        if (rawCadence !== null) {
            if (!isSpaceDigestCadence(rawCadence)) {
                return {
                    Success: false,
                    ResultCode: 'VALIDATION_ERROR',
                    Message: `Invalid Cadence '${rawCadence}'. Expected Daily, Weekly, Immediate, or Custom.`,
                };
            }
            cadence = rawCadence;
        }

        const rawSpaceId = extractOptionalString(params.Params, 'SpaceID');
        let spaceId: string | undefined;
        if (rawSpaceId !== null) {
            const normalized = normalizeNoticeUuid(rawSpaceId);
            if (!normalized) {
                return {
                    Success: false,
                    ResultCode: 'VALIDATION_ERROR',
                    Message: `Invalid SpaceID '${rawSpaceId}'. Expected a valid UUID.`,
                };
            }
            spaceId = normalized;
        }

        const parsedDryRun = parseOptionalBoolean(params.Params, 'DryRun');
        if (!parsedDryRun.ok) {
            return {
                Success: false,
                ResultCode: 'VALIDATION_ERROR',
                Message: `Invalid DryRun '${parsedDryRun.raw}'. Expected a boolean value.`,
            };
        }

        const parsedForceWindow = parseOptionalBoolean(params.Params, 'ForceWindow');
        if (!parsedForceWindow.ok) {
            return {
                Success: false,
                ResultCode: 'VALIDATION_ERROR',
                Message: `Invalid ForceWindow '${parsedForceWindow.raw}'. Expected a boolean value.`,
            };
        }

        let outcome;
        try {
            outcome = await CollaborationEngine.Instance.RunScopedSpaceDigests(
                {
                    Cadence: cadence,
                    ...(spaceId ? { SpaceID: spaceId } : {}),
                    ...(parsedDryRun.value !== undefined ? { DryRun: parsedDryRun.value } : {}),
                    ...(parsedForceWindow.value !== undefined ? { ForceWindow: parsedForceWindow.value } : {}),
                },
                params.ContextUser,
                provider,
            );
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            return {
                Success: false,
                ResultCode: 'FAILED',
                Message: detail || 'Scoped space digest run failed.',
            };
        }

        const skippedCount = outcome.SuppressedCount;
        setOutputParam(params.Params, 'DeliveredCount', outcome.DeliveredCount);
        setOutputParam(params.Params, 'SkippedCount', skippedCount);
        setOutputParam(params.Params, 'CheckpointsAdvancedCount', outcome.CheckpointsAdvancedCount);

        if (!outcome.Success) {
            return {
                Success: false,
                ResultCode: 'FAILED',
                Message: outcome.ErrorMessage ?? 'Scoped space digest run failed.',
            };
        }

        return {
            Success: true,
            ResultCode: 'SUCCESS',
            Message: `Completed ${cadence} scoped space digest run: ${outcome.DeliveredCount} delivered, ${skippedCount} skipped, ${outcome.CheckpointsAdvancedCount} checkpoints advanced.`,
        };
    }
}

/** Retains {@link RunScopedSpaceDigestsAction} in server bundles for `MJGlobal.Instance.ClassFactory`. */
export function LoadRunScopedSpaceDigestsAction(): void {
    void RunScopedSpaceDigestsAction;
}

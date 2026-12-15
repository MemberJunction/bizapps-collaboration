import { BaseEntity, BaseEntityEvent, BaseEntityResult, LogError, LogStatus, ValidationErrorInfo, ValidationErrorType, type UserInfo, type ValidationResult } from '@memberjunction/core';
import { MJEventType, MJGlobal, RegisterClass, type MJEvent } from '@memberjunction/global';
import { ResolvePersonIDForUser } from '@mj-biz-apps/common-entities';
import { mjBizAppsTasksTaskCommentEntity } from '@mj-biz-apps/tasks-entities';
import {
    TaskAssignmentEntityServer as TasksTaskAssignmentEntityServer,
    TaskDecisionEntityServer as TasksTaskDecisionEntityServer,
} from '@mj-biz-apps/tasks-entities-server';
import { requireSystemUser } from './load-graph.js';
import { assigneeSeatMessage, filedTask } from './task-space.js';
import { asMetadata } from './uuid.js';

export const PARTICIPANT_ROLE_ID = 'AAF434FD-EF58-4857-854E-2607ACAF763B';

/**
 * These gates run for every save of the entity. One class wins per entity, and a class registered with no priority
 * takes the highest existing priority plus one, so whichever of two unrelated classes loads last would win and the
 * other's rules would never run.
 *
 * bizapps-tasks has its own server classes for assignments and decisions (since 1.11: who an approval task may be
 * reassigned to, and who may decide one). The gates here extend those classes, the way the task class does. Extending
 * one imports it, so it always registers first, and 100 stays above it; and its rules run through super, so neither
 * app drops the other's. Comments have no bizapps-tasks server class; that gate sits at 2, above the generated class.
 *
 * The checks apply only when the caller holds Space Participant, matched by role id. Everyone else keeps
 * bizapps-tasks' own rules. Stamping happens on create only.
 */
export function isSpaceParticipant(user: UserInfo): boolean {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return (user.UserRoles ?? []).some((role) => (role.RoleID ?? '').toLowerCase() === PARTICIPANT_ROLE_ID.toLowerCase());
}

@RegisterClass(BaseEntity, 'MJ_BizApps_Tasks: Task Comments', 2)
export class TaskCommentEntityServer extends mjBizAppsTasksTaskCommentEntity {
    public override async ValidateAsync(): Promise<ValidationResult> {
        const result = await super.ValidateAsync();
        const user = this.ContextCurrentUser;
        if (!user || !isSpaceParticipant(user)) return result;
        const personId = await callerPersonId(this, user);
        if (!this.IsSaved) {
            if (!personId) return refuse(result, 'Comment refused: the signer has no person record.');
            this.PersonID = personId;
            return result;
        }
        const previous = this.Fields.find((field) => field.Name === 'PersonID')?.OldValue as string | null | undefined;
        if (!personId || (previous && previous.toLowerCase() !== personId.toLowerCase())) {
            return refuse(result, 'Comment refused: only the author can change it.');
        }
        if (previous) this.PersonID = previous;
        return result;
    }
}

@RegisterClass(BaseEntity, 'MJ_BizApps_Tasks: Task Decisions', 100)
export class TaskDecisionEntityServer extends TasksTaskDecisionEntityServer {
    public override async ValidateAsync(): Promise<ValidationResult> {
        const user = this.ContextCurrentUser;
        // A participant's new decision is stamped with their own person first: bizapps-tasks' rule on who may decide an
        // approval reads the decider from the record, and must read the signer, not what the caller sent
        let signerHasNoPerson = false;
        if (user && isSpaceParticipant(user) && !this.IsSaved) {
            const personId = await callerPersonId(this, user);
            if (personId) this.DecidedByPersonID = personId;
            else signerHasNoPerson = true;
        }
        const result = await super.ValidateAsync();
        if (signerHasNoPerson) return refuse(result, 'Decision refused: the signer has no person record.');
        return result;
    }
}

@RegisterClass(BaseEntity, 'MJ_BizApps_Tasks: Task Assignments', 100)
export class TaskAssignmentEntityServer extends TasksTaskAssignmentEntityServer {
    public override async ValidateAsync(): Promise<ValidationResult> {
        const result = await super.ValidateAsync();
        const user = this.ContextCurrentUser;
        if (user && isSpaceParticipant(user) && !this.IsSaved) {
            const personId = await callerPersonId(this, user);
            if (!personId) return refuse(result, 'Assignment refused: the signer has no person record.');
            this.AssignedByPersonID = personId;
        }
        const seat = await assigneeSeatMessage(this);
        if (seat) return refuse(result, seat);
        return result;
    }

    private failDelete(message: string): false {
        const result = new BaseEntityResult();
        result.Success = false;
        result.Type = 'delete';
        result.Message = message;
        this.RegisterResultHistoryEntry(result);
        return false;
    }

    public override async Delete(options?: Parameters<BaseEntity['Delete']>[0]): Promise<boolean> {
        const provider = this.ProviderToUse ? asMetadata(this.ProviderToUse) : null;
        if (provider?.EntityByName && this.TaskID) {
            try {
                const system = await requireSystemUser(this);
                const place = await filedTask(provider, system, this.TaskID);
                if (place?.closedAt) {
                    const msg = 'Assignment delete refused: cannot delete assignments in a closed space.';
                    LogError(msg);
                    return this.failDelete(msg);
                }
            } catch (error) {
                LogError(`Assignment delete check for task ${this.TaskID}: ${error instanceof Error ? error.message : String(error)}`);
                return this.failDelete('Assignment delete refused: the space could not be read.');
            }
        }
        return super.Delete(options);
    }
}

export async function callerPersonId(entity: BaseEntity, user: UserInfo): Promise<string | null> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    try {
        const system = await requireSystemUser(entity);
        const provider = asMetadata(entity.ProviderToUse);
        if (!provider) return null;
        return await ResolvePersonIDForUser(user, provider, system);
    } catch (error) {
        LogError(`Task person lookup: ${error instanceof Error ? error.message : String(error)}`);
        return null;
    }
}

function refuse(result: ValidationResult, message: string): ValidationResult {
    result.Success = false;
    result.Errors.push(new ValidationErrorInfo('PersonID', message, null, ValidationErrorType.Failure));
    return result;
}

const WATCHED = [
    ['MJ_BizApps_Tasks: Tasks', 'CollaborationTaskEntityServer'],
    ['MJ_BizApps_Tasks: Task Comments', 'TaskCommentEntityServer'],
    ['MJ_BizApps_Tasks: Task Decisions', 'TaskDecisionEntityServer'],
    ['MJ_BizApps_Tasks: Task Assignments', 'TaskAssignmentEntityServer'],
] as const;

export function reportCollaborationClasses(when: 'startup' | 'request'): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    for (const [key, expected] of WATCHED) {
        const matches = MJGlobal.Instance.ClassFactory.GetAllRegistrations(BaseEntity, key);
        const winner = MJGlobal.Instance.ClassFactory.GetRegistration(BaseEntity, key);
        const name = (winner?.SubClass as { name?: string } | undefined)?.name ?? 'none';
        const line = `${key}: ${name} at ${winner?.Priority ?? 'none'}; registered ${matches.map((row) => `${(row.SubClass as { name?: string }).name}@${row.Priority}`).join(', ')}`;
        if (name === expected) {
            if (when === 'startup') LogStatus(line);
        } else {
            LogError(`Collaboration lost the gate at ${when}. ${line}`);
        }
    }
}

let noted = false;
function noteCollaborationRequest(): void {
    if (noted) return;
    noted = true;
    reportCollaborationClasses('request');
}

/** The first entity save, not our own ValidateAsync, so a lost class still gets checked. */
export function watchCollaborationClasses(): void {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const store = MJGlobal.Instance.GetGlobalObjectStore() as Record<string, unknown>;
    const key = '___BizAppsCollaboration___ClassWatch___';
    if (store[key]) return;
    store[key] = MJGlobal.Instance.GetEventListener(true).subscribe((event: MJEvent) => {
        if (event.event !== MJEventType.ComponentEvent || event.eventCode !== BaseEntity.BaseEventCode) return;
        const entityEvent = event.args as BaseEntityEvent;
        if (entityEvent?.type === 'save') noteCollaborationRequest();
    });
}

export function LoadTaskAttributionEntityServer(): void {
    void TaskCommentEntityServer;
    void TaskDecisionEntityServer;
    void TaskAssignmentEntityServer;
}

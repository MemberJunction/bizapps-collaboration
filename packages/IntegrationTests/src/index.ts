import { LoadScopedSearchAction } from '@memberjunction/core-actions';
import { LoadGeneratedEntities as LoadCommonEntities } from '@mj-biz-apps/common-entities';
import { LoadGeneratedEntities as LoadTaskEntities } from '@mj-biz-apps/tasks-entities';
import { loadModule as LoadCollabEntities, LoadCollaborationPermissionProvider } from '@mj-biz-apps/collaboration-entities';
import {
    LoadSpaceEntityServer,
    LoadSpaceMemberEntityServer,
    LoadSpaceItemEntityServer,
    LoadShareNoticeEntityServer,
    LoadItemUseEntityServer,
    LoadSpaceAnchorEntityServer,
    LoadSpaceGrantEntityServer,
    LoadSpaceNoteEntityServer,
    LoadSpaceMemberPinEntityServer,
    LoadSpaceTypeEntityServer,
    LoadSpaceTypeStatusEntityServer,
    LoadSpaceNoticeEventEntityServer,
    LoadSpaceNoticeWatermarkEntityServer,
    LoadSpaceDigestCheckpointEntityServer,
    LoadSpaceAgentSourceReceiptEntityServer,
    LoadCollaborationTaskEntityServer,
    LoadTaskAttributionEntityServer,
    LoadCollaborationAIRunLockdown,
    LoadCollaborationSecurityAuditOperations,
    LoadCollaborationSpaceNoticeOperations,
    LoadCollaborationNotificationOperations,
    LoadCollaborationDigestOperations,
    LoadCollaborationChatWritePermissionProvider,
    LoadCollaborationPromptComponentResolver,
    LoadCollaborationSpaceItemArtifactPermissionDelegate,
    LoadCollaborationContactPrivacyOperations,
    LoadCollaborationCalendarOperations,
    LoadCollaborationShareCheckOperations,
    LoadCollaborationPrioritiesOperations,
    LoadRunScopedSpaceDigestsAction,
    LoadSpaceAudienceActions,
} from '@mj-biz-apps/collaboration-core-entities-server';

LoadScopedSearchAction();
LoadCommonEntities();
LoadTaskEntities();
LoadCollabEntities();
LoadCollaborationPermissionProvider();
LoadSpaceEntityServer();
LoadSpaceMemberEntityServer();
LoadSpaceItemEntityServer();
LoadShareNoticeEntityServer();
LoadItemUseEntityServer();
LoadSpaceAnchorEntityServer();
LoadSpaceGrantEntityServer();
LoadSpaceNoteEntityServer();
LoadSpaceMemberPinEntityServer();
LoadSpaceTypeEntityServer();
LoadSpaceTypeStatusEntityServer();
LoadSpaceNoticeEventEntityServer();
LoadSpaceNoticeWatermarkEntityServer();
LoadSpaceDigestCheckpointEntityServer();
LoadSpaceAgentSourceReceiptEntityServer();
LoadCollaborationTaskEntityServer();
LoadTaskAttributionEntityServer();
LoadCollaborationAIRunLockdown();
LoadCollaborationSecurityAuditOperations();
LoadCollaborationSpaceNoticeOperations();
LoadCollaborationNotificationOperations();
LoadCollaborationDigestOperations();
LoadCollaborationChatWritePermissionProvider();
LoadCollaborationPromptComponentResolver();
LoadCollaborationSpaceItemArtifactPermissionDelegate();
LoadCollaborationContactPrivacyOperations();
LoadCollaborationCalendarOperations();
LoadCollaborationShareCheckOperations();
LoadCollaborationPrioritiesOperations();
LoadRunScopedSpaceDigestsAction();
LoadSpaceAudienceActions();

import './agents/index.js';
import './checks/collab-world.checks.js';
import './checks/people-fls.checks.js';
import './checks/parent-assignees.checks.js';
import './checks/room.checks.js';
import './checks/write-gates.checks.js';
import './checks/extensions.checks.js';
import './checks/subtypes.checks.js';
import './checks/row-filters.checks.js';
import './checks/library.checks.js';
import './checks/agent.checks.js';
import './checks/features.checks.js';
import './checks/stage1.checks.js';
import './checks/stage2.checks.js';
import './checks/stage3.checks.js';
import './checks/stage4.checks.js';
import './checks/space-meetings.checks.js';
import './checks/adversarial-persona.checks.js';
import './checks/cross-stack-enterprise.checks.js';
import './checks/round2-substrate.checks.js';
import './checks/space-note-to-artifact-doc.checks.js';
import './checks/dual-dialect-metadata.checks.js';

export * from './entity-names.js';
export * from './wire.js';
export { loadWorld } from './world/load-world.js';
export { purgeWorld } from './world/purge-world.js';

export function LoadCollaborationIntegrationTests(): void {}

/**
 * NT-1 Server Comms v2 Transport Adapter (`MJCommsV2NotificationTransport`).
 *
 * Bridges Collaboration's preference-gated NT-1 notification payloads into
 * MemberJunction's `@memberjunction/notifications` (`NotificationEngine`) and
 * optional `@memberjunction/communication-engine` direct-message dispatcher.
 */

import { LogError, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { NotificationEngine, type SendNotificationParams } from '@memberjunction/notifications';
import {
    COLLABORATION_SPACES_ENTITY_NAME,
    RegisterCollaborationSpaceApprovalDetailPlugin,
    shouldSuppressTasksDuplicateNotification,
    SUPPRESS_TASKS_DUPLICATE_KEY,
    type CollaborationNotificationChannel,
    type CommsV2NotificationPayload,
    type SpaceTaskDuplicateCheckContext,
} from '@mj-biz-apps/collaboration-core';
import {
    COLLABORATION_APP_ID,
    type CollaborationCommsV2Transport,
    type CommsV2TransportDispatchRequest,
    type CommsV2TransportDispatchResult,
    GetCollaborationCommsV2Transport,
    LoadCollaborationDigestOperations,
    LoadCollaborationNotificationOperations,
    RegisterCollaborationCommsV2Transport,
} from '@mj-biz-apps/collaboration-engine-base';

/** Semantic priority levels aligned with MJ Edge 10 `UserNotification.Priority`. */
export type CollaborationNotificationPriority = 'Low' | 'Normal' | 'High';

/**
 * Forward-compatible `SendNotificationParams` surface carrying MJ Edge 10 fields
 * (`priority`, `needsAction`, `sourceApplicationId`, `resourceEntityName`) cleanly
 * across both 6.3.0-edge.4 and 6.3.0-edge.10+ runtimes.
 */
export interface ExtendedSendNotificationParams extends SendNotificationParams {
    priority?: CollaborationNotificationPriority;
    needsAction?: boolean;
    sourceApplicationId?: string;
    resourceEntityName?: string;
}

/** Shared global-store key read by `bizapps-tasks` `TaskNotificationHandler` to suppress duplicate task notifications. */
export const BIZAPPS_TASKS_SUPPRESSOR_STORE_KEY = '___BizAppsTasks___NotificationSuppressors';

type TaskSuppressorPredicate = (context: SpaceTaskDuplicateCheckContext) => boolean;

interface GlobalSuppressorStore {
    [BIZAPPS_TASKS_SUPPRESSOR_STORE_KEY]?: Map<string, TaskSuppressorPredicate>;
}

/**
 * Resolves forward-compatible Edge 10 notification metadata (`priority`, `needsAction`,
 * `sourceApplicationId`, `resourceEntityName`) for a Collaboration Comms v2 payload.
 */
export function resolveEdge10NotificationAttributes(payload: CommsV2NotificationPayload): {
    priority: CollaborationNotificationPriority;
    needsAction: boolean;
    sourceApplicationId: string;
    resourceEntityName: string;
} {
    let priority: CollaborationNotificationPriority = 'Normal';
    let needsAction = false;

    if (payload.NotificationTypeName === 'Collaboration: Space Invite') {
        priority = 'Normal';
        needsAction = true;
    } else {
        switch (payload.EventType) {
            case 'Mention':
                priority = 'High';
                needsAction = true;
                break;
            case 'Approval':
                priority = 'High';
                needsAction = true;
                break;
            case 'Task':
                priority = 'Normal';
                needsAction = true;
                break;
            case 'Digest':
                priority = 'Low';
                needsAction = false;
                break;
            case 'Share':
            case 'StatusChanged':
            case 'Reply':
            default:
                priority = 'Normal';
                needsAction = false;
                break;
        }
    }

    const resourceEntityName =
        payload.ResourceConfiguration?.resourceEntityName?.trim() ||
        COLLABORATION_SPACES_ENTITY_NAME;

    return {
        priority,
        needsAction,
        sourceApplicationId: COLLABORATION_APP_ID,
        resourceEntityName,
    };
}

/**
 * Registers Collaboration's Space-task dedup predicate under {@link SUPPRESS_TASKS_DUPLICATE_KEY}
 * in the shared `MJGlobal` suppressor map consulted by `bizapps-tasks`, confirming Space tasks
 * backed by `MJ_BizApps_Tasks: Tasks` never double-notify.
 */
export function EnsureCollaborationTasksDuplicateSuppressorRegistered(): void {
    const store = MJGlobal.Instance.GetGlobalObjectStore() as GlobalSuppressorStore;
    if (!(store[BIZAPPS_TASKS_SUPPRESSOR_STORE_KEY] instanceof Map)) {
        store[BIZAPPS_TASKS_SUPPRESSOR_STORE_KEY] = new Map<string, TaskSuppressorPredicate>();
    }
    store[BIZAPPS_TASKS_SUPPRESSOR_STORE_KEY].set(
        SUPPRESS_TASKS_DUPLICATE_KEY,
        shouldSuppressTasksDuplicateNotification,
    );
}

export interface CommsV2DirectMessagePayload {
    Channel: 'Email' | 'SMS' | 'Chat';
    ProviderName?: string;
    MessageTypeName: string;
    To: string;
    Subject: string;
    Body: string;
    Payload: CommsV2NotificationPayload;
    Provider: IMetadataProvider;
    SystemUser: UserInfo;
}

export type CommsV2DirectMessageDispatcher = (request: CommsV2DirectMessagePayload) => Promise<boolean>;

let registeredDirectMessageDispatcher: CommsV2DirectMessageDispatcher | null = null;

export function SetCollaborationCommsV2DirectMessageDispatcher(
    dispatcher: CommsV2DirectMessageDispatcher | null,
): void {
    registeredDirectMessageDispatcher = dispatcher;
}

export function GetCollaborationCommsV2DirectMessageDispatcher(): CommsV2DirectMessageDispatcher | null {
    return registeredDirectMessageDispatcher;
}

export function ResetCollaborationCommsV2DirectMessageDispatcher(): void {
    registeredDirectMessageDispatcher = null;
}

/**
 * Live server Comms v2 notification transport backed by MJ `NotificationEngine`
 * (In-App `MJ: User Notifications` + template-based Email/SMS) and optional
 * direct `CommunicationEngine` message dispatch (for Chat and untemplated channels).
 */
export class MJCommsV2NotificationTransport implements CollaborationCommsV2Transport {
    public readonly Name = 'MJCommsV2NotificationTransport';

    public async Dispatch(request: CommsV2TransportDispatchRequest): Promise<CommsV2TransportDispatchResult> {
        const { Payload, Provider, SystemUser } = request;
        const deliveredChannels: CollaborationNotificationChannel[] = [];
        const errors: string[] = [];
        let inAppNotificationId: string | null = null;
        let emailDispatched = false;
        let smsDispatched = false;
        let chatDispatched = false;

        const wantsUnifiedChannels =
            Payload.Channels.InApp || Payload.Channels.Email || Payload.Channels.SMS;

        if (wantsUnifiedChannels) {
            try {
                await NotificationEngine.Instance.Config(false, SystemUser, Provider);
                const edge10 = resolveEdge10NotificationAttributes(Payload);
                const params: ExtendedSendNotificationParams = {
                    userId: Payload.RecipientUserID,
                    typeNameOrId: Payload.NotificationTypeName,
                    title: Payload.Title,
                    message: Payload.Message,
                    resourceTypeId: Payload.ResourceTypeID,
                    resourceRecordId: Payload.ResourceRecordID,
                    resourceConfiguration: Payload.ResourceConfiguration,
                    templateData: Payload.TemplateData,
                    priority: edge10.priority,
                    needsAction: edge10.needsAction,
                    sourceApplicationId: edge10.sourceApplicationId,
                    resourceEntityName: edge10.resourceEntityName,
                    // Channels were already gated by NT-1 preference evaluation; pass both
                    // forceDeliveryChannels and subtractive allowedDeliveryChannels ceiling.
                    forceDeliveryChannels: {
                        inApp: Payload.Channels.InApp,
                        email: Payload.Channels.Email,
                        sms: Payload.Channels.SMS,
                    },
                    allowedDeliveryChannels: {
                        inApp: Payload.Channels.InApp,
                        email: Payload.Channels.Email,
                        sms: Payload.Channels.SMS,
                    },
                };
                const sendResult = await NotificationEngine.Instance.SendNotification(params, SystemUser);

                if (sendResult.success) {
                    if (Payload.Channels.InApp && sendResult.deliveryChannels.inApp) {
                        deliveredChannels.push('InApp');
                        inAppNotificationId = sendResult.inAppNotificationId ?? null;
                    }
                    if (Payload.Channels.Email && sendResult.deliveryChannels.email && sendResult.emailSent !== false) {
                        deliveredChannels.push('Email');
                        emailDispatched = true;
                    }
                    if (Payload.Channels.SMS && sendResult.deliveryChannels.sms && sendResult.smsSent !== false) {
                        deliveredChannels.push('SMS');
                        smsDispatched = true;
                    }
                } else if (sendResult.errors && sendResult.errors.length > 0) {
                    errors.push(...sendResult.errors);
                }
            } catch (error) {
                const msg = error instanceof Error ? error.message : String(error);
                LogError(`MJCommsV2NotificationTransport: NotificationEngine dispatch failed: ${msg}`);
                errors.push(msg);
            }
        }

        const directDispatcher = GetCollaborationCommsV2DirectMessageDispatcher();
        if (directDispatcher && Payload.Channels.Chat && Payload.RecipientChatHandle) {
            try {
                const sent = await directDispatcher({
                    Channel: 'Chat',
                    MessageTypeName: 'Chat',
                    To: Payload.RecipientChatHandle,
                    Subject: Payload.Subject,
                    Body: Payload.Message,
                    Payload,
                    Provider,
                    SystemUser,
                });
                if (sent) {
                    deliveredChannels.push('Chat');
                    chatDispatched = true;
                }
            } catch (error) {
                const msg = error instanceof Error ? error.message : String(error);
                LogError(`MJCommsV2NotificationTransport: Chat dispatch failed: ${msg}`);
                errors.push(msg);
            }
        }

        return {
            Success: errors.length === 0 && (deliveredChannels.length > 0 || !wantsUnifiedChannels),
            DeliveredChannels: deliveredChannels,
            InAppNotificationID: inAppNotificationId,
            EmailDispatched: emailDispatched,
            SMSDispatched: smsDispatched,
            ChatDispatched: chatDispatched,
            ...(errors.length > 0 ? { ErrorMessage: errors.join('; ') } : {}),
        };
    }
}

/**
 * Ensures the NT-1 `BaseRemotableOperation` classes are retained, registers the Space-task
 * duplicate suppressor and Space Approval detail plugin, and installs the default
 * {@link MJCommsV2NotificationTransport} when no custom/test transport is registered.
 */
export function EnsureCollaborationCommsV2TransportRegistered(): void {
    LoadCollaborationNotificationOperations();
    LoadCollaborationDigestOperations();
    EnsureCollaborationTasksDuplicateSuppressorRegistered();
    RegisterCollaborationSpaceApprovalDetailPlugin();
    if (!GetCollaborationCommsV2Transport()) {
        RegisterCollaborationCommsV2Transport(new MJCommsV2NotificationTransport());
    }
}

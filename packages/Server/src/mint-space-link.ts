import { CommunicationEngine } from '@memberjunction/communication-engine';
import { Message } from '@memberjunction/communication-types';
import { type UserInfo } from '@memberjunction/core';
import { configInfo } from '@memberjunction/server';
import { handInviteToEngine, type InviteEmail } from '@mj-biz-apps/collaboration-core';
import {
    inviteSpaceMember as inviteSpaceMemberCore,
    mintSpaceLink as mintSpaceLinkCore,
    resolveInvitedSeatsForUser,
    resolveMagicLinkHost,
    setMagicLinkHostProvider,
    SPACE_INVITE_NOTIFICATION_TYPE,
    type IdpSignInNotification,
    type MagicLinkHost,
    type MintSpaceLinkResult,
    type ResolvedInvitedSeat,
    type ResolveInvitedSeatsResult,
    type ResolvedTargetApplication,
} from '@mj-biz-apps/collaboration-core-entities-server';

async function sendInviteEmailViaEngine(system: UserInfo, providerName: string, draft: InviteEmail): Promise<boolean> {
    return handInviteToEngine(
        {
            SendSingleMessage: async (pName, type, message) => {
                const engine = CommunicationEngine.Instance;
                await engine.Config(false, system);
                const mail = new Message();
                mail.From = message.from;
                mail.To = message.to;
                mail.Subject = message.subject;
                mail.Body = message.body;
                return engine.SendSingleMessage(pName, type, mail);
            },
        },
        providerName,
        draft,
    );
}

function resolveIdpInvitesEnabled(magic: typeof configInfo.magicLink): boolean {
    const fromConfig = magic != null && 'idpInvites' in magic ? magic.idpInvites === true : false;
    return fromConfig || process.env.MAGIC_LINK_IDP_INVITES === 'true' || process.env.COLLABORATION_IDP_INVITES === 'true';
}

setMagicLinkHostProvider(() => {
    const magic = configInfo?.magicLink;
    const publicUrl =
        configInfo?.publicUrl ||
        (configInfo?.baseUrl ? `${configInfo.baseUrl}:${configInfo.graphqlPort ?? 4000}${configInfo.graphqlRootPath || ''}` : 'http://localhost:4000');
    return {
        enabled: magic?.enabled ?? true,
        idpInvites: resolveIdpInvitesEnabled(magic),
        publicUrl,
        restrictedRoleName: magic?.restrictedRoleName || 'Magic Link Baseline',
        grantableRoleNames: magic?.grantableRoleNames ?? ['Space Participant'],
        inviteIssuerRoleNames: magic?.inviteIssuerRoleNames ?? [],
        communicationProvider: magic?.communicationProvider,
        fromAddress: magic?.fromAddress ?? '',
        defaultExpiresInHours: magic?.defaultExpiresInHours ?? 72,
        provisioningGuard: magic?.provisioningGuard === 'warn' ? 'warn' : 'block',
        sendInviteEmail: sendInviteEmailViaEngine,
    };
});

export async function mintSpaceLink(input: Parameters<typeof mintSpaceLinkCore>[0]): Promise<MintSpaceLinkResult> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    const host = input.host ? { sendInviteEmail: sendInviteEmailViaEngine, ...input.host } : resolveMagicLinkHost();
    return mintSpaceLinkCore({ ...input, host });
}

export async function inviteSpaceMember(input: Parameters<typeof inviteSpaceMemberCore>[0]): Promise<MintSpaceLinkResult> {  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    return mintSpaceLink(input);
}

export {
    resolveInvitedSeatsForUser,  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    resolveMagicLinkHost,  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    setMagicLinkHostProvider,  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
    SPACE_INVITE_NOTIFICATION_TYPE,
    type IdpSignInNotification,
    type MagicLinkHost,
    type MintSpaceLinkResult,
    type ResolvedInvitedSeat,
    type ResolveInvitedSeatsResult,
    type ResolvedTargetApplication,
};

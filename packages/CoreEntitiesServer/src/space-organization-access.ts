/**
 * Who may act for an organization in Collaboration, and who belongs to one (`Space.OrganizationID`, a BizApps Common organization).
 *
 * Two rules read it:
 * - **A top-level space stamped with an organization** is created only by someone who may act for that organization: the system
 *   user (a host's own server code, such as a sync that opens an organization's spaces), a holder of the
 *   'Administer Spaces of Every Organization' authorization, or a user whose BizApps Common person belongs to it. 'Administer Spaces'
 *   alone, which every UI user holds by default, lets a user open a root that names no organization, or one they belong to.
 * - **A seat that sees the Team band** in an organization's space is held only by someone who belongs to the organization. Outsiders
 *   are part of the design (a space is "a bounded group of people, some of them from outside the organization"), so they are seated,
 *   but only on a role that cannot see Team: the Shared band, the band the Outside admin, Outside member and Guest roles hold. A seat
 *   the system user writes is the host's own decision (its sync seats whom its rules say, an accreditor's reviewers in an applicant's
 *   space, for one) and is not judged here.
 *
 * "Belongs" is an Active BizApps Common `Relationship` from the user's person to the organization that has not ended, of one of the
 * membership types ({@link SpaceOrganizationAccess.MembershipRelationshipTypes}: Member, Employee, Board Member, Volunteer). A customer,
 * consultant or any other tie to the organization does not make a person one of its own. A host with its own notion of membership registers a subclass under {@link SPACE_ORGANIZATION_ACCESS_KEY}, for example
 * `@RegisterClass(SpaceOrganizationAccess, SPACE_ORGANIZATION_ACCESS_KEY, 10)`, and overrides {@link SpaceOrganizationAccess.MembershipRelationshipTypes} or {@link SpaceOrganizationAccess.UserBelongsToOrganization}.
 * Every read here runs as the system user, keyed by the user being judged.
 */
import { type IMetadataProvider, RunView, type UserInfo, WellKnownUserSource } from '@memberjunction/core';
import { EscapeSQLString, MJGlobal, RegisterClass, UUIDsEqual } from '@memberjunction/global';
import { ResolvePersonIDsForUsers } from '@mj-biz-apps/common-entities';
import { CollaborationEngine } from './CollaborationEngine.js';
import { parseUuid } from './uuid.js';

/** The registration key of the rule; a host registers its subclass under it. */
export const SPACE_ORGANIZATION_ACCESS_KEY = 'Default';

/** BizApps Common's person-to-organization relationships. */
const RELATIONSHIPS = 'MJ_BizApps_Common: Relationships';

@RegisterClass(SpaceOrganizationAccess, SPACE_ORGANIZATION_ACCESS_KEY)
export class SpaceOrganizationAccess {
    /** The rule in force: the highest-priority registration. */
    public static get Current(): SpaceOrganizationAccess {
        const access = MJGlobal.Instance.ClassFactory.CreateInstance<SpaceOrganizationAccess>(SpaceOrganizationAccess, SPACE_ORGANIZATION_ACCESS_KEY);
        return access ?? new SpaceOrganizationAccess();
    }

    /**
     * The BizApps Common relationship types that make a person one of the organization's own. The same four BizApps Committees
     * counts, so a host that runs both judges membership one way.
     */
    public get MembershipRelationshipTypes(): readonly string[] {
        return ['Member', 'Employee', 'Board Member', 'Volunteer'];
    }

    /** True when the user is the system user, the identity a host's own server code writes as. */
    public async IsSystemUser(user: UserInfo | null | undefined, provider: IMetadataProvider): Promise<boolean> {
        if (!user?.ID) return false;
        const system = await WellKnownUserSource.Instance.GetSystemUser(provider);
        return !!system && UUIDsEqual(system.ID, user.ID);
    }

    /**
     * True when the user may name the organization on a new top-level space: the system user, a holder of
     * 'Administer Spaces of Every Organization', or a user who belongs to the organization.
     */
    public async MayActForOrganization(organizationId: string, user: UserInfo, provider: IMetadataProvider): Promise<boolean> {
        const organization = parseUuid(organizationId);
        if (!organization) return false;
        if (await this.IsSystemUser(user, provider)) return true;
        if (CollaborationEngine.Instance.UserMayAdministerEveryOrganization(user, provider)) return true;
        return this.UserBelongsToOrganization(organization, user.ID, provider);
    }

    /**
     * True when the seat a writer is saving may see the Team band in a space of the organization: the writer is the system user, or
     * the person seated belongs to the organization. An outsider takes a role that cannot see Team instead.
     */
    public async MayHoldTeamSeat(organizationId: string, inviteeUserId: string, writer: UserInfo, provider: IMetadataProvider): Promise<boolean> {
        const organization = parseUuid(organizationId);
        const invitee = parseUuid(inviteeUserId);
        if (!organization || !invitee) return false;
        if (await this.IsSystemUser(writer, provider)) return true;
        return this.UserBelongsToOrganization(organization, invitee, provider);
    }

    /**
     * True when the user's BizApps Common person (an Active one) holds an Active relationship to the organization, of one of
     * {@link MembershipRelationshipTypes}, that has started and has not ended. A relationship dated to start later does not
     * count yet, as in BizApps Common's own organization membership.
     * Throws when a read fails, so a write is refused rather than judged on a partial answer.
     */
    public async UserBelongsToOrganization(organizationId: string, userId: string, provider: IMetadataProvider): Promise<boolean> {
        const organization = parseUuid(organizationId);
        const user = parseUuid(userId);
        if (!organization || !user) return false;
        const system = await WellKnownUserSource.Instance.GetSystemUser(provider);
        if (!system) throw new Error('The system user is not available, so organization membership cannot be read.');
        const people = await ResolvePersonIDsForUsers([user], provider, system, { ActiveOnly: true });
        const person = parseUuid(people.get(user) ?? null);
        if (!person) return false;
        const today = new Date().toISOString().slice(0, 10);
        const types = this.MembershipRelationshipTypes.map((t) => `'${EscapeSQLString(t)}'`).join(', ');
        const result = await RunView.FromMetadataProvider(provider).RunView<{ ID: string }>({
            EntityName: RELATIONSHIPS,
            ExtraFilter: `FromPersonID = '${person}' AND ToOrganizationID = '${organization}' AND Status = 'Active' ` +
                `AND (StartDate IS NULL OR StartDate <= '${today}') AND (EndDate IS NULL OR EndDate >= '${today}') ` +
                `AND RelationshipType IN (${types})`,
            Fields: ['ID'],
            MaxRows: 1,
            ResultType: 'simple',
        }, system);
        if (!result.Success) throw new Error(`Organization membership could not be read: ${result.ErrorMessage ?? 'unknown error'}`);
        return (result.Results?.length ?? 0) > 0;
    }
}

/** Keeps the class (and its registration) in a host's bundle. */
export function LoadSpaceOrganizationAccess(): void {
    void SpaceOrganizationAccess;
}

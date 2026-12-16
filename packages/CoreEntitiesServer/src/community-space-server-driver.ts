/**
 * CommunitySpaceServerDriver
 * The server driver of the shipped Community space type (`community`). Extensibility plan § 5 and § 10.3; the plan's D18 and § 13.
 */

import { RegisterClass } from '@memberjunction/global';
import { BaseSpaceTypeServerDriver } from './base-space-type-server-driver.js';

/** The ClassFactory key the shipped Community type names in `SpaceType.ServerDriverClass`. */
export const COMMUNITY_SPACE_SERVER_DRIVER = 'CommunitySpaceServerDriver';

/**
 * The Community type's driver, as v0.x ships it: Collaboration's default rules, under the name the type row gives.
 *
 * What sets a community apart is its surface: joining by itself (`JoinMode = SelfServe`), being listed to people who are not in it
 * (`Discoverability = Listed`), and later moderation, reputation and public profiles. The plan models those two axes and defers the
 * surface until a customer needs it (§ 13; the roadmap's Horizon 4 and H0.9, call 18). None of it can live here even then: a driver
 * only narrows (extensibility plan § 11), and self-serve join and listed reads widen who reaches a space, which is the engine's
 * gate and the Record Access row filters' to decide. Which types may sit under a community (Working Group, Cohort) is the type's
 * `Children.AllowedTypeCodes`, and its member cap is the type's `MemberCap`; the engine judges both for every type.
 *
 * So this class adds no rule. It is registered so the type can name it, giving the community surface one place to put the rules it
 * narrows, without a type row that names a driver no server registers: such a type refuses every write (see `ServerDriverRegistry`).
 */
@RegisterClass(BaseSpaceTypeServerDriver, COMMUNITY_SPACE_SERVER_DRIVER)
export class CommunitySpaceServerDriver extends BaseSpaceTypeServerDriver {}

/** Tree-shaking anchor: a host that calls it keeps the module, and with it the registration. */
export function LoadCommunitySpaceServerDriver(): void {
    // Importing the module registers the class
}

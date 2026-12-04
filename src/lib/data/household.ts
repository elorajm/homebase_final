import type { HouseholdDraft, InvitationDraft } from '#lib/domain/drafts';
import type {
	Household,
	HouseholdRole,
	Invitation,
	InvitationStatus,
	IsoDate,
	Member
} from '#lib/domain/types';

/**
 * The household management data contract. The page and its components depend only on
 * these types and on `HouseholdSource`, so the mock can be swapped for a GraphQL client in
 * `src/lib/data/index.ts` without touching the Svelte files. Permission failures surface
 * as `HouseholdError` values with the API's error codes (see `#lib/domain/household`).
 */

/** A household the current person belongs to, with their role in it. */
export interface HouseholdMembership {
	household: Household;
	role: HouseholdRole;
	memberCount: number;
}

export interface InvitationSummary extends Invitation {
	status: InvitationStatus;
}

export interface HouseholdSettingsData {
	today: IsoDate;
	household: Household;
	myRole: HouseholdRole;
	members: Member[];
	/** Admin only, as in the API. Empty for members. */
	invitations: InvitationSummary[];
	/** Every household the current person belongs to, for switching and leaving. */
	memberships: HouseholdMembership[];
}

/** The one time a code is visible: right after it is created. */
export interface CreatedInvitation {
	invitation: InvitationSummary;
	code: string;
}

export interface HouseholdQuery {
	householdId: string;
	memberId: string;
}

export interface ShellHouseholds {
	memberships: HouseholdMembership[];
	activeHouseholdId: string;
}

export interface HouseholdSource {
	/** Households for the sidebar switcher. */
	listMemberships(memberId: string): Promise<ShellHouseholds>;
	/** Remembers which household the person is looking at. A preference, not a permission. */
	selectHousehold(householdId: string, memberId: string): Promise<void>;
	load(query: HouseholdQuery): Promise<HouseholdSettingsData>;
	createHousehold(draft: HouseholdDraft, memberId: string): Promise<Household>;
	updateHousehold(householdId: string, draft: HouseholdDraft, memberId: string): Promise<Household>;
	deleteHousehold(householdId: string, memberId: string): Promise<void>;
	/** Redeems an invitation code. Always grants the `member` role. */
	joinHousehold(code: string, memberId: string): Promise<Household>;
	changeRole(
		householdId: string,
		targetMemberId: string,
		role: HouseholdRole,
		memberId: string
	): Promise<void>;
	/** Removes a member. A person may remove themself to leave the household. */
	removeMember(householdId: string, targetMemberId: string, memberId: string): Promise<void>;
	createInvitation(
		householdId: string,
		draft: InvitationDraft,
		memberId: string
	): Promise<CreatedInvitation>;
	revokeInvitation(householdId: string, invitationId: string, memberId: string): Promise<void>;
}

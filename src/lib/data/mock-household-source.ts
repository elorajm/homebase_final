import { addDays } from '#lib/domain/dates';
import type { HouseholdDraft, InvitationDraft } from '#lib/domain/drafts';
import {
	HouseholdError,
	canManageHousehold,
	formatInvitationCode,
	generateInvitationCode,
	invitationStatus,
	isLastAdmin,
	isWellFormedInvitationCode,
	normalizeInvitationCode,
	validateHouseholdDraft,
	validateInvitationDraft
} from '#lib/domain/household';
import type { Household, HouseholdRole, Invitation, Member } from '#lib/domain/types';
import { mockState, type MockInvitation } from '#lib/mock/state';
import type {
	CreatedInvitation,
	HouseholdMembership,
	HouseholdSettingsData,
	HouseholdSource,
	InvitationSummary,
	ShellHouseholds
} from './household';

/** Runs a synchronous mock operation as a promise, so a thrown error becomes a rejection. */
function run<T>(operation: () => T): Promise<T> {
	return new Promise((resolve, reject) => {
		try {
			resolve(operation());
		} catch (error) {
			reject(error instanceof Error ? error : new Error(String(error)));
		}
	});
}

/**
 * Household management against the shared mock state. It enforces the same role rules the
 * API will, so the page behaves the way it will once a GraphQL source replaces this one.
 */
export function createMockHouseholdSource(random: () => number = Math.random): HouseholdSource {
	function requireHousehold(householdId: string): Household {
		const household = mockState.householdById(householdId);
		if (!household) throw new HouseholdError('NOT_FOUND');
		return household;
	}

	function requireMember(householdId: string, memberId: string): HouseholdRole {
		const role = mockState.roleOf(householdId, memberId);
		if (!role) throw new HouseholdError('NOT_FOUND');
		return role;
	}

	function requireAdmin(householdId: string, memberId: string): void {
		if (!canManageHousehold(requireMember(householdId, memberId))) {
			throw new HouseholdError('FORBIDDEN');
		}
	}

	function memberships(memberId: string): HouseholdMembership[] {
		return mockState.membershipsOf(memberId).map(({ household, role }) => ({
			household: { ...household },
			role,
			memberCount: mockState.membersOf(household.id).length
		}));
	}

	function summarize(invitation: MockInvitation): InvitationSummary {
		const { id, createdOn, expiresOn, maxUses, useCount, revokedOn } = invitation;
		const stored: Invitation = { id, createdOn, expiresOn, maxUses, useCount, revokedOn };
		return { ...stored, status: invitationStatus(stored, mockState.today) };
	}

	function onlyHouseholdMessage(action: string): string {
		return `This is your only household. Create or join another one before ${action} it.`;
	}

	/** Keeps the shell pointed at a household the person still belongs to. */
	function ensureActiveMembership(memberId: string): void {
		if (mockState.roleOf(mockState.activeHouseholdId, memberId)) return;
		const next = mockState.membershipsOf(memberId)[0];
		if (next) mockState.activeHouseholdId = next.household.id;
	}

	function detach(householdId: string, memberId: string): void {
		const members = mockState.membersOf(householdId);
		if (memberId === mockState.currentUser.id && mockState.membershipsOf(memberId).length === 1) {
			throw new HouseholdError('CONFLICT', onlyHouseholdMessage('leaving'));
		}
		if (isLastAdmin(members, memberId)) throw new HouseholdError('LAST_ADMIN_REQUIRED');
		mockState.membersByHousehold[householdId] = members.filter((member) => member.id !== memberId);
		for (const task of mockState.tasksOf(householdId)) {
			if (task.assigneeId === memberId) task.assigneeId = null;
		}
		ensureActiveMembership(mockState.currentUser.id);
	}

	return {
		listMemberships(memberId): Promise<ShellHouseholds> {
			return run(() => ({
				memberships: memberships(memberId),
				activeHouseholdId: mockState.activeHouseholdId
			}));
		},

		selectHousehold(householdId, memberId) {
			return run(() => {
				requireMember(householdId, memberId);
				mockState.activeHouseholdId = householdId;
			});
		},

		load({ householdId, memberId }): Promise<HouseholdSettingsData> {
			return run(() => {
				const household = requireHousehold(householdId);
				const myRole = requireMember(householdId, memberId);
				const invitations = canManageHousehold(myRole)
					? mockState.invitationsOf(householdId).map(summarize).reverse()
					: [];
				return {
					today: mockState.today,
					household: { ...household },
					myRole,
					members: mockState.membersOf(householdId).map((member) => ({ ...member })),
					invitations,
					memberships: memberships(memberId)
				};
			});
		},

		createHousehold(draft: HouseholdDraft, memberId) {
			return run(() => {
				const checked = validateHouseholdDraft(draft);
				if (!checked.ok) throw new HouseholdError('VALIDATION_FAILED');
				const household: Household = { id: mockState.nextId('household'), ...checked.value };
				const creator: Member = { ...mockState.currentUser, id: memberId, role: 'admin' };
				mockState.households.push(household);
				mockState.membersByHousehold[household.id] = [creator];
				mockState.activeHouseholdId = household.id;
				return { ...household };
			});
		},

		updateHousehold(householdId, draft, memberId) {
			return run(() => {
				const household = requireHousehold(householdId);
				requireAdmin(householdId, memberId);
				const checked = validateHouseholdDraft(draft);
				if (!checked.ok) throw new HouseholdError('VALIDATION_FAILED');
				Object.assign(household, checked.value);
				return { ...household };
			});
		},

		deleteHousehold(householdId, memberId) {
			return run(() => {
				requireHousehold(householdId);
				requireAdmin(householdId, memberId);
				if (mockState.membershipsOf(memberId).length === 1) {
					throw new HouseholdError('CONFLICT', onlyHouseholdMessage('deleting'));
				}
				mockState.households = mockState.households.filter((item) => item.id !== householdId);
				delete mockState.membersByHousehold[householdId];
				mockState.invitations = mockState.invitations.filter(
					(invitation) => invitation.householdId !== householdId
				);
				ensureActiveMembership(memberId);
			});
		},

		joinHousehold(code, memberId) {
			return run(() => {
				const normalized = normalizeInvitationCode(code);
				if (!isWellFormedInvitationCode(normalized)) throw new HouseholdError('INVITATION_INVALID');
				const invitation = mockState.invitations.find(
					(candidate) => normalizeInvitationCode(candidate.code) === normalized
				);
				if (!invitation || invitationStatus(invitation, mockState.today) !== 'active') {
					throw new HouseholdError('INVITATION_INVALID');
				}
				const household = requireHousehold(invitation.householdId);
				if (mockState.roleOf(household.id, memberId)) throw new HouseholdError('ALREADY_MEMBER');
				const joiner: Member = { ...mockState.currentUser, id: memberId, role: 'member' };
				mockState.membersOf(household.id).push(joiner);
				invitation.useCount += 1;
				mockState.activeHouseholdId = household.id;
				return { ...household };
			});
		},

		changeRole(householdId, targetMemberId, role, memberId) {
			return run(() => {
				requireAdmin(householdId, memberId);
				const members = mockState.membersOf(householdId);
				const target = members.find((member) => member.id === targetMemberId);
				if (!target) throw new HouseholdError('NOT_FOUND');
				if (target.role === role) return;
				if (role === 'member' && isLastAdmin(members, targetMemberId)) {
					throw new HouseholdError('LAST_ADMIN_REQUIRED');
				}
				target.role = role;
			});
		},

		removeMember(householdId, targetMemberId, memberId) {
			return run(() => {
				requireHousehold(householdId);
				const myRole = requireMember(householdId, memberId);
				if (targetMemberId !== memberId && !canManageHousehold(myRole)) {
					throw new HouseholdError('FORBIDDEN');
				}
				if (!mockState.roleOf(householdId, targetMemberId)) throw new HouseholdError('NOT_FOUND');
				detach(householdId, targetMemberId);
			});
		},

		createInvitation(householdId, draft: InvitationDraft, memberId): Promise<CreatedInvitation> {
			return run(() => {
				requireHousehold(householdId);
				requireAdmin(householdId, memberId);
				const checked = validateInvitationDraft(draft);
				if (!checked.ok) throw new HouseholdError('VALIDATION_FAILED');
				const code = formatInvitationCode(generateInvitationCode(random));
				const invitation: MockInvitation = {
					id: mockState.nextId('invitation'),
					householdId,
					code,
					createdOn: mockState.today,
					expiresOn: addDays(mockState.today, checked.value.expiresInDays),
					maxUses: checked.value.maxUses,
					useCount: 0,
					revokedOn: null
				};
				mockState.invitations.push(invitation);
				return { invitation: summarize(invitation), code };
			});
		},

		revokeInvitation(householdId, invitationId, memberId) {
			return run(() => {
				requireAdmin(householdId, memberId);
				const invitation = mockState.invitations.find(
					(candidate) => candidate.id === invitationId && candidate.householdId === householdId
				);
				if (!invitation) throw new HouseholdError('NOT_FOUND');
				// Revoking twice is harmless, as in the API.
				invitation.revokedOn ??= mockState.today;
			});
		}
	};
}

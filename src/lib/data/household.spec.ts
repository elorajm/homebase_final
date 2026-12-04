import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_CURRENT_USER, SAMPLE_JOIN_CODE } from '#lib/mock/sample-data';
import { mockState, resetMockState } from '#lib/mock/state';
import { HouseholdError } from '#lib/domain/household';
import { createMockHouseholdSource } from './mock-household-source';

const SAM = SAMPLE_CURRENT_USER.id;
const RIVERA = 'household-rivera';
const OAK = 'household-oak';

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
	try {
		await promise;
		return undefined;
	} catch (error) {
		return error instanceof HouseholdError ? error.code : 'OTHER';
	}
}

describe('mock household source', () => {
	beforeEach(resetMockState);

	it('shows invitations to admins only', async () => {
		const source = createMockHouseholdSource();
		const asAdmin = await source.load({ householdId: RIVERA, memberId: SAM });
		const asMember = await source.load({ householdId: OAK, memberId: SAM });

		expect(asAdmin.myRole).toBe('admin');
		expect(asAdmin.invitations.length).toBeGreaterThan(0);
		expect(asMember.myRole).toBe('member');
		expect(asMember.invitations).toEqual([]);
		expect(asMember.memberships.map((item) => item.household.id)).toEqual([RIVERA, OAK]);
	});

	it('lets only admins edit details, and validates the draft', async () => {
		const source = createMockHouseholdSource();
		const draft = { name: '  Rivera Home  ', timeZone: 'America/Denver', currencyCode: 'USD' };

		expect(await codeOf(source.updateHousehold(OAK, draft, SAM))).toBe('FORBIDDEN');
		expect(await codeOf(source.updateHousehold(RIVERA, { ...draft, name: ' ' }, SAM))).toBe(
			'VALIDATION_FAILED'
		);
		const updated = await source.updateHousehold(RIVERA, draft, SAM);
		expect(updated.name).toBe('Rivera Home');
		expect(mockState.household.name).toBe('Rivera Home');
	});

	it('creates a household with the creator as admin and makes it active', async () => {
		const source = createMockHouseholdSource();
		const created = await source.createHousehold(
			{ name: 'Lake House', timeZone: 'America/Chicago', currencyCode: 'CAD' },
			SAM
		);

		expect(mockState.activeHouseholdId).toBe(created.id);
		expect(mockState.roleOf(created.id, SAM)).toBe('admin');
		const shell = await source.listMemberships(SAM);
		expect(shell.memberships).toHaveLength(3);
	});

	it('joins with a code in any format, once, and rejects bad or used codes', async () => {
		const source = createMockHouseholdSource();
		const joined = await source.joinHousehold(
			SAMPLE_JOIN_CODE.toLowerCase().replace(/-/g, ' '),
			SAM
		);

		expect(joined.name).toBe('Pinewood Cabin');
		expect(mockState.roleOf(joined.id, SAM)).toBe('member');
		expect(mockState.activeHouseholdId).toBe(joined.id);
		expect(await codeOf(source.joinHousehold(SAMPLE_JOIN_CODE, SAM))).toBe('ALREADY_MEMBER');
		expect(await codeOf(source.joinHousehold('not a code', SAM))).toBe('INVITATION_INVALID');
		expect(await codeOf(source.joinHousehold('RVRA-YZ23-4567-89AB', SAM))).toBe(
			'INVITATION_INVALID'
		);
	});

	it('protects the last admin and clears a removed member’s chores', async () => {
		const source = createMockHouseholdSource();

		expect(await codeOf(source.changeRole(RIVERA, SAM, 'member', SAM))).toBe('LAST_ADMIN_REQUIRED');
		expect(await codeOf(source.removeMember(RIVERA, SAM, SAM))).toBe('LAST_ADMIN_REQUIRED');
		expect(await codeOf(source.removeMember(OAK, 'member-theo', SAM))).toBe('FORBIDDEN');

		await source.changeRole(RIVERA, 'member-alex', 'admin', SAM);
		await source.changeRole(RIVERA, SAM, 'member', SAM);
		expect(mockState.roleOf(RIVERA, SAM)).toBe('member');

		await source.removeMember(RIVERA, 'member-jordan', 'member-alex');
		expect(mockState.roleOf(RIVERA, 'member-jordan')).toBeUndefined();
		expect(mockState.tasks.some((task) => task.assigneeId === 'member-jordan')).toBe(false);
	});

	it('moves the shell to another household after leaving or deleting the active one', async () => {
		const source = createMockHouseholdSource();
		await source.selectHousehold(OAK, SAM);
		await source.removeMember(OAK, SAM, SAM);
		expect(mockState.activeHouseholdId).toBe(RIVERA);

		expect(await codeOf(source.deleteHousehold(RIVERA, SAM))).toBe('CONFLICT');
		await source.createHousehold({ name: 'Spare', timeZone: 'UTC', currencyCode: 'USD' }, SAM);
		await source.deleteHousehold(RIVERA, SAM);
		expect(mockState.householdById(RIVERA)).toBeUndefined();
		expect(mockState.activeHouseholdId).not.toBe(RIVERA);
	});

	it('creates a code that can be copied and joined, and revokes it once', async () => {
		const source = createMockHouseholdSource(() => 0.5);
		const created = await source.createInvitation(RIVERA, { expiresInDays: 7, maxUses: 2 }, SAM);

		expect(created.code).toMatch(/^[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){3}$/);
		expect(created.invitation.status).toBe('active');
		expect(created.invitation.expiresOn).toBe('2026-11-27');
		expect(await codeOf(source.createInvitation(OAK, { expiresInDays: 7, maxUses: 1 }, SAM))).toBe(
			'FORBIDDEN'
		);
		expect(
			await codeOf(source.createInvitation(RIVERA, { expiresInDays: 7, maxUses: 99 }, SAM))
		).toBe('VALIDATION_FAILED');

		await source.revokeInvitation(RIVERA, created.invitation.id, SAM);
		await source.revokeInvitation(RIVERA, created.invitation.id, SAM);
		const settings = await source.load({ householdId: RIVERA, memberId: SAM });
		expect(settings.invitations.find((item) => item.id === created.invitation.id)?.status).toBe(
			'revoked'
		);
		expect(await codeOf(source.joinHousehold(created.code, 'member-noor'))).toBe(
			'INVITATION_INVALID'
		);
	});
});

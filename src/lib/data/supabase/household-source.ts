import type { HouseholdDraft, InvitationDraft } from '#lib/domain/drafts';
import { HouseholdError, invitationStatus, validateHouseholdDraft } from '#lib/domain/household';
import type { Household, Member } from '#lib/domain/types';
import type { HomeBaseSupabaseClient } from '#lib/supabase/database';
import type {
	CreatedInvitation,
	HouseholdMembership,
	HouseholdSettingsData,
	HouseholdSource,
	ShellHouseholds
} from '../household';
import { household as unwrap, toHouseholdError } from './errors';
import {
	toHousehold,
	toHouseholdUpdate,
	toInvitation,
	toMember,
	todayIn,
	type InvitationListRow
} from './mappers';

const INVITATION_COLUMNS =
	'id, household_id, max_uses, use_count, expires_at, revoked_at, created_at';

/**
 * Household management against Supabase. Row-level security and the database functions
 * enforce the permissions; this source turns their results and errors into the app's types.
 */
export function createSupabaseHouseholdSource(client: HomeBaseSupabaseClient): HouseholdSource {
	async function membersOf(householdId: string): Promise<Member[]> {
		const rows = unwrap(
			await client
				.from('household_members')
				.select('user_id, role, joined_at')
				.eq('household_id', householdId)
				.order('joined_at', { ascending: true })
		);
		const ids = rows.map((row) => row.user_id);
		const profiles = ids.length
			? unwrap(await client.from('profiles').select('id, display_name').in('id', ids))
			: [];
		const byId = new Map(profiles.map((profile) => [profile.id, profile]));
		return rows.map((row) => toMember(row.user_id, row.role, byId.get(row.user_id)));
	}

	async function householdById(householdId: string): Promise<Household> {
		return toHousehold(
			unwrap(await client.from('households').select('*').eq('id', householdId).single())
		);
	}

	async function memberships(memberId: string): Promise<HouseholdMembership[]> {
		const mine = unwrap(
			await client
				.from('household_members')
				.select('household_id, role, joined_at')
				.eq('user_id', memberId)
				.order('joined_at', { ascending: true })
		);
		if (mine.length === 0) return [];
		const ids = mine.map((row) => row.household_id);
		const [households, allMembers] = await Promise.all([
			client.from('households').select('*').in('id', ids),
			client.from('household_members').select('household_id').in('household_id', ids)
		]);
		const householdRows = unwrap(households);
		const counts = new Map<string, number>();
		for (const row of unwrap(allMembers)) {
			counts.set(row.household_id, (counts.get(row.household_id) ?? 0) + 1);
		}
		return mine.flatMap((row) => {
			const found = householdRows.find((candidate) => candidate.id === row.household_id);
			if (!found) return [];
			return [
				{
					household: toHousehold(found),
					role: row.role,
					memberCount: counts.get(row.household_id) ?? 1
				}
			];
		});
	}

	async function setActive(householdId: string | null, memberId: string): Promise<void> {
		unwrap(
			await client
				.from('profiles')
				.update({ active_household_id: householdId })
				.eq('id', memberId)
				.select('id')
		);
	}

	return {
		async listMemberships(memberId): Promise<ShellHouseholds> {
			const [list, profile] = await Promise.all([
				memberships(memberId),
				client.from('profiles').select('active_household_id').eq('id', memberId).maybeSingle()
			]);
			const remembered = profile.data?.active_household_id ?? null;
			const active = list.find((item) => item.household.id === remembered) ?? list[0] ?? null;
			return { memberships: list, activeHouseholdId: active?.household.id ?? '' };
		},

		async selectHousehold(householdId, memberId) {
			await setActive(householdId, memberId);
		},

		async load({ householdId, memberId }): Promise<HouseholdSettingsData> {
			const [household, members, list] = await Promise.all([
				householdById(householdId),
				membersOf(householdId),
				memberships(memberId)
			]);
			const myRole = members.find((member) => member.id === memberId)?.role;
			if (!myRole) throw new HouseholdError('NOT_FOUND');
			const today = todayIn(household.timeZone);

			let invitations: HouseholdSettingsData['invitations'] = [];
			if (myRole === 'admin') {
				const rows = unwrap(
					await client
						.from('invitations')
						.select(INVITATION_COLUMNS)
						.eq('household_id', householdId)
						.order('created_at', { ascending: false })
				);
				invitations = (rows as InvitationListRow[]).map((row) => {
					const invitation = toInvitation(row, household.timeZone);
					return { ...invitation, status: invitationStatus(invitation, today) };
				});
			}

			return { today, household, myRole, members, invitations, memberships: list };
		},

		async createHousehold(draft: HouseholdDraft, memberId) {
			const checked = validateHouseholdDraft(draft);
			if (!checked.ok) throw new HouseholdError('VALIDATION_FAILED');
			const id = unwrap(
				await client.rpc('create_household', {
					p_name: checked.value.name,
					p_time_zone: checked.value.timeZone,
					p_currency_code: checked.value.currencyCode
				})
			);
			await setActive(id, memberId);
			return householdById(id);
		},

		async updateHousehold(householdId, draft, memberId) {
			void memberId;
			const checked = validateHouseholdDraft(draft);
			if (!checked.ok) throw new HouseholdError('VALIDATION_FAILED');
			const rows = unwrap(
				await client
					.from('households')
					.update(toHouseholdUpdate(checked.value))
					.eq('id', householdId)
					.select('*')
			);
			// Row-level security hides the row from non-admins instead of raising.
			const row = rows[0];
			if (!row) throw new HouseholdError('FORBIDDEN');
			return toHousehold(row);
		},

		async deleteHousehold(householdId, memberId) {
			// The function returns void, so only an error means the deletion did not happen.
			const { error } = await client.rpc('delete_household', { p_household_id: householdId });
			if (error) throw toHouseholdError(error);
			const remaining = await memberships(memberId);
			await setActive(remaining[0]?.household.id ?? null, memberId);
		},

		async joinHousehold(code, memberId) {
			const id = unwrap(await client.rpc('redeem_invitation', { p_code: code }));
			await setActive(id, memberId);
			return householdById(id);
		},

		async changeRole(householdId, targetMemberId, role, memberId) {
			void memberId;
			const rows = unwrap(
				await client
					.from('household_members')
					.update({ role })
					.eq('household_id', householdId)
					.eq('user_id', targetMemberId)
					.select('user_id')
			);
			if (rows.length === 0) throw new HouseholdError('FORBIDDEN');
		},

		async removeMember(householdId, targetMemberId, memberId) {
			const rows = unwrap(
				await client
					.from('household_members')
					.delete()
					.eq('household_id', householdId)
					.eq('user_id', targetMemberId)
					.select('user_id')
			);
			if (rows.length === 0) throw new HouseholdError('FORBIDDEN');
			if (targetMemberId === memberId) {
				const remaining = await memberships(memberId);
				await setActive(remaining[0]?.household.id ?? null, memberId);
			}
		},

		async createInvitation(
			householdId,
			draft: InvitationDraft,
			memberId
		): Promise<CreatedInvitation> {
			void memberId;
			const [created] = unwrap(
				await client.rpc('create_invitation', {
					p_household_id: householdId,
					p_expires_in_days: draft.expiresInDays,
					p_max_uses: draft.maxUses
				})
			);
			if (!created) throw new HouseholdError('CONFLICT');
			const household = await householdById(householdId);
			const today = todayIn(household.timeZone);
			const invitation = toInvitation(
				{
					id: created.invitation_id,
					household_id: householdId,
					max_uses: draft.maxUses,
					use_count: 0,
					expires_at: created.expires_at,
					revoked_at: null,
					created_at: new Date().toISOString()
				},
				household.timeZone
			);
			return {
				invitation: { ...invitation, status: invitationStatus(invitation, today) },
				code: created.code
			};
		},

		async revokeInvitation(householdId, invitationId, memberId) {
			const rows = unwrap(
				await client
					.from('invitations')
					.update({ revoked_at: new Date().toISOString(), revoked_by: memberId })
					.eq('id', invitationId)
					.eq('household_id', householdId)
					.select('id')
			);
			if (rows.length === 0) throw new HouseholdError('FORBIDDEN');
		}
	};
}

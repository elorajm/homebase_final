import type { HomeBaseSupabaseClient } from '#lib/supabase/database';
import type { LeaderboardData, LeaderboardSource } from '../leaderboard';
import { household as unwrap } from './errors';
import { toHousehold, toMember, toTransaction, todayIn } from './mappers';

/** The leaderboard against Supabase. Totals are summed from the ledger, never stored. */
export function createSupabaseLeaderboardSource(client: HomeBaseSupabaseClient): LeaderboardSource {
	return {
		async load({ householdId }): Promise<LeaderboardData> {
			const [householdRow, memberRows, ledger] = await Promise.all([
				client.from('households').select('*').eq('id', householdId).single(),
				client
					.from('household_members')
					.select('user_id, role, joined_at')
					.eq('household_id', householdId)
					.order('joined_at', { ascending: true }),
				client
					.from('point_ledger')
					.select('*')
					.eq('household_id', householdId)
					.order('created_at', { ascending: true })
			]);
			const household = toHousehold(unwrap(householdRow));
			const rows = unwrap(memberRows);
			const ids = rows.map((row) => row.user_id);
			const profiles = ids.length
				? unwrap(await client.from('profiles').select('id, display_name').in('id', ids))
				: [];
			const byId = new Map(profiles.map((profile) => [profile.id, profile]));
			return {
				today: todayIn(household.timeZone),
				household,
				members: rows.map((row) => toMember(row.user_id, row.role, byId.get(row.user_id))),
				transactions: unwrap(ledger).map((row) => toTransaction(row, household.timeZone))
			};
		}
	};
}

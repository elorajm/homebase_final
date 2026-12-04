import type { PageLoad } from './$types';
import { toResult } from '#lib/data/result';

/** Reads the household ledger through the leaderboard source, so it follows every completion. */
export const load: PageLoad = async ({ parent }) => {
	const { currentUser, activeHouseholdId, sources } = await parent();

	const board = activeHouseholdId
		? await toResult(
				sources.leaderboard.load({ householdId: activeHouseholdId, memberId: currentUser.id }),
				'The leaderboard could not be loaded.'
			)
		: null;

	return {
		currentUser,
		needsHousehold: activeHouseholdId === null,
		members: board?.status === 'ok' ? board.data.members : [],
		transactions: board?.status === 'ok' ? board.data.transactions : [],
		householdName: board?.status === 'ok' ? board.data.household.name : null,
		loadError: board?.status === 'error' ? board.message : null
	};
};

import type { PageLoad } from './$types';
import { leaderboardSource } from '#lib/data';
import { toResult } from '#lib/data/result';

/** Reads the household ledger through the leaderboard source, so it follows every completion. */
export const load: PageLoad = async ({ parent }) => {
	const { currentUser, activeHouseholdId } = await parent();

	const board = await toResult(
		leaderboardSource.load({ householdId: activeHouseholdId, memberId: currentUser.id }),
		'The leaderboard could not be loaded.'
	);

	return {
		currentUser,
		members: board.status === 'ok' ? board.data.members : [],
		transactions: board.status === 'ok' ? board.data.transactions : [],
		householdName: board.status === 'ok' ? board.data.household.name : null,
		loadError: board.status === 'error' ? board.message : null
	};
};

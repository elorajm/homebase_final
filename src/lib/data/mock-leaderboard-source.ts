import { mockState } from '#lib/mock/state';
import type { LeaderboardData, LeaderboardSource } from './leaderboard';
import { fromSync } from './result';

/** Reads the household's ledger from the shared mock state, so totals follow every completion. */
export function createMockLeaderboardSource(): LeaderboardSource {
	return {
		load({ householdId, memberId }): Promise<LeaderboardData> {
			return fromSync(() => {
				const household = mockState.householdById(householdId);
				if (!household || !mockState.roleOf(householdId, memberId)) {
					throw new Error('That household could not be found.');
				}
				return {
					today: mockState.today,
					household: { ...household },
					members: mockState.membersOf(householdId).map((member) => ({ ...member })),
					transactions: mockState.transactionsOf(householdId).map((entry) => ({ ...entry }))
				};
			});
		}
	};
}

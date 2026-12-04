import type { Household, IsoDate, Member, PointTransaction } from '#lib/domain/types';

/** What the leaderboard page needs: current members and the household's point ledger. */
export interface LeaderboardData {
	today: IsoDate;
	household: Household;
	members: Member[];
	transactions: PointTransaction[];
}

export interface LeaderboardSource {
	load(query: { householdId: string; memberId: string }): Promise<LeaderboardData>;
}

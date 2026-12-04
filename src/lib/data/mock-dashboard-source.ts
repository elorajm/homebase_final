import { mockState, toggleMockTask } from '#lib/mock/state';
import type { DashboardData, DashboardQuery, DashboardSource } from './dashboard';
import {
	choreStats,
	choresForToday,
	memberSummaries,
	recentActivity,
	upcomingChores
} from './dashboard-selectors';

const UPCOMING_LIMIT = 5;
const ACTIVITY_LIMIT = 6;

/**
 * Builds the dashboard from the shared mock state. A GraphQL source would replace the
 * body of `load` with one query and `toggleTask` with one mutation.
 */
export function createMockDashboardSource(): DashboardSource {
	return {
		load(query: DashboardQuery): Promise<DashboardData> {
			if (query.preview === 'error') {
				return Promise.reject(new Error('HomeBase could not reach the household data service.'));
			}

			const { today } = mockState;
			const household = mockState.householdById(query.householdId) ?? mockState.household;
			const members = mockState.membersOf(household.id);
			const tasks = query.preview === 'empty' ? [] : mockState.tasksOf(household.id);
			const transactions = query.preview === 'empty' ? [] : mockState.transactionsOf(household.id);
			const upcoming = upcomingChores(tasks, today);

			return Promise.resolve({
				today,
				household: { ...household },
				members: memberSummaries(members, transactions),
				stats: choreStats(tasks, today),
				todaysChores: choresForToday(tasks, today),
				upcomingChores: upcoming.slice(0, UPCOMING_LIMIT),
				upcomingRemaining: Math.max(0, upcoming.length - UPCOMING_LIMIT),
				recentActivity: recentActivity(transactions, members, ACTIVITY_LIMIT)
			});
		},

		toggleTask(_householdId, taskId, actingMemberId) {
			toggleMockTask(taskId, actingMemberId);
			return Promise.resolve();
		}
	};
}

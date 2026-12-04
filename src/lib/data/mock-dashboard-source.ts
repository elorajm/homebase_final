import { upcomingEvents } from '#lib/domain/calendar';
import { TaskError } from '#lib/domain/tasks';
import { mockState } from '#lib/mock/state';
import { createMockTaskSource } from './mock-task-source';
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
const EVENT_LIMIT = 4;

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
				upcomingEvents:
					query.preview === 'empty' || household.id !== mockState.activeHouseholdId
						? []
						: upcomingEvents(mockState.events, today, EVENT_LIMIT),
				recentActivity: recentActivity(transactions, members, ACTIVITY_LIMIT)
			});
		},

		/** Routes through the task source, so the same permission and duplicate-award rules apply. */
		toggleTask(householdId, taskId, actingMemberId) {
			const found = mockState.taskById(taskId);
			if (!found) return Promise.reject(new TaskError('NOT_FOUND'));
			const tasks = createMockTaskSource();
			const change = found.task.completed
				? tasks.reopenTask(householdId, taskId, actingMemberId)
				: tasks.completeTask(householdId, taskId, actingMemberId);
			return change.then(() => undefined);
		}
	};
}

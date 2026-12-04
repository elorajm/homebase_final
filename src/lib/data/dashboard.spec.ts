import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_CURRENT_USER, SAMPLE_TODAY } from '#lib/mock/sample-data';
import { mockState, resetMockState } from '#lib/mock/state';
import { loadDashboard } from './dashboard';
import { choreStats, choresForToday, recentActivity, upcomingChores } from './dashboard-selectors';
import { createMockDashboardSource } from './mock-dashboard-source';

const HOUSEHOLD = 'household-rivera';

describe('dashboard selectors', () => {
	beforeEach(resetMockState);

	it('splits chores into pending, completed, and overdue so the tiles add up', () => {
		const stats = choreStats(mockState.tasks, SAMPLE_TODAY);
		expect(stats).toEqual({ total: 11, pending: 8, completed: 2, overdue: 1 });
		expect(stats.pending + stats.completed + stats.overdue).toBe(stats.total);
	});

	it('lists overdue chores before those due today and leaves out finished ones', () => {
		const today = choresForToday(mockState.tasks, SAMPLE_TODAY);
		expect(today.map((task) => task.id)).toEqual([
			'task-laundry',
			'task-dishwasher',
			'task-cat',
			'task-plants'
		]);
	});

	it('orders upcoming chores soonest first', () => {
		const dates = upcomingChores(mockState.tasks, SAMPLE_TODAY).map((task) => task.dueDate);
		expect(dates).toEqual([...dates].sort());
		expect(dates.every((date) => date > SAMPLE_TODAY)).toBe(true);
	});

	it('turns reversals into reopened activity and keeps the feed newest first', () => {
		const feed = recentActivity(mockState.transactions, mockState.members, 20);
		expect(feed[0]?.occurredOn).toBe('2026-11-20');
		const reopened = feed.find((item) => item.id === 'pt-10');
		expect(reopened?.kind).toBe('reopened');
		expect(reopened?.memberName).toBe('Riley Rivera');
	});
});

describe('mock dashboard source', () => {
	beforeEach(resetMockState);

	it('reflects a toggled chore in the statistics and the activity feed', async () => {
		const source = createMockDashboardSource();
		await source.toggleTask(HOUSEHOLD, 'task-dishwasher', SAMPLE_CURRENT_USER.id);
		const data = await source.load({ householdId: HOUSEHOLD });

		expect(data.stats.completed).toBe(3);
		expect(data.todaysChores.some((task) => task.id === 'task-dishwasher')).toBe(false);
		expect(data.recentActivity[0]).toMatchObject({
			kind: 'completed',
			taskTitle: 'Empty the dishwasher',
			memberName: 'Jordan Rivera',
			points: 5
		});
	});

	it('returns empty sections for the empty preview and an error value for the error preview', async () => {
		const source = createMockDashboardSource();
		const empty = await loadDashboard(source, { householdId: HOUSEHOLD, preview: 'empty' });
		expect(empty.status).toBe('ok');
		if (empty.status === 'ok') {
			expect(empty.data.stats.total).toBe(0);
			expect(empty.data.todaysChores).toEqual([]);
			expect(empty.data.members).toHaveLength(4);
		}

		const failed = await loadDashboard(source, { householdId: HOUSEHOLD, preview: 'error' });
		expect(failed).toEqual({
			status: 'error',
			message: 'HomeBase could not reach the household data service.'
		});
	});
});

import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_CURRENT_USER } from '#lib/mock/sample-data';
import { mockState, resetMockState } from '#lib/mock/state';
import { TaskError } from '#lib/domain/tasks';
import { computeLeaderboard } from '#lib/domain/points';
import { createMockDashboardSource } from './mock-dashboard-source';
import { createMockTaskSource } from './mock-task-source';

const SAM = SAMPLE_CURRENT_USER.id;
const RIVERA = 'household-rivera';
const OAK = 'household-oak';

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
	try {
		await promise;
		return undefined;
	} catch (error) {
		return error instanceof TaskError ? error.code : 'OTHER';
	}
}

function pointsFor(memberId: string): number {
	return (
		computeLeaderboard(mockState.members, mockState.transactions).find(
			(entry) => entry.memberId === memberId
		)?.points ?? 0
	);
}

describe('mock task source', () => {
	beforeEach(resetMockState);

	it('awards points to the assignee once, even if completion is attempted twice', async () => {
		const source = createMockTaskSource();
		const before = pointsFor('member-jordan');

		const result = await source.completeTask(RIVERA, 'task-dishwasher', SAM);
		expect(result).toEqual({ pointsAwarded: 5, awardedToId: 'member-jordan' });
		expect(pointsFor('member-jordan')).toBe(before + 5);

		expect(await codeOf(source.completeTask(RIVERA, 'task-dishwasher', SAM))).toBe(
			'ALREADY_COMPLETED'
		);
		expect(pointsFor('member-jordan')).toBe(before + 5);
	});

	it('reverses the award once on reopen, and a later completion earns again', async () => {
		const source = createMockTaskSource();
		const before = pointsFor('member-riley');

		expect(await source.reopenTask(RIVERA, 'task-vacuum', SAM)).toEqual({ pointsReversed: 5 });
		expect(pointsFor('member-riley')).toBe(before - 5);
		expect(await codeOf(source.reopenTask(RIVERA, 'task-vacuum', SAM))).toBe('NOT_COMPLETED');
		expect(pointsFor('member-riley')).toBe(before - 5);

		await source.completeTask(RIVERA, 'task-vacuum', SAM);
		expect(pointsFor('member-riley')).toBe(before);
		expect(mockState.completions.filter((item) => item.taskId === 'task-vacuum')).toHaveLength(2);
	});

	it('lets members mark only their own tasks and blocks future occurrences', async () => {
		const source = createMockTaskSource();

		expect(await codeOf(source.completeTask(RIVERA, 'task-dishwasher', 'member-alex'))).toBe(
			'FORBIDDEN'
		);
		expect(await codeOf(source.completeTask(RIVERA, 'task-recycling', SAM))).toBe(
			'OCCURRENCE_IN_FUTURE'
		);
		const own = await source.completeTask(RIVERA, 'task-plants', 'member-alex');
		expect(own.pointsAwarded).toBe(3);
	});

	it('restricts creating, editing, and archiving to admins and validates drafts', async () => {
		const source = createMockTaskSource();
		const draft = {
			title: '  Sweep the porch ',
			description: '',
			assigneeId: 'member-riley',
			priority: 'low' as const,
			pointsValue: 4,
			dueDate: '2026-11-21',
			recurrence: 'none' as const
		};

		expect(await codeOf(source.createTask(OAK, draft, SAM))).toBe('FORBIDDEN');
		expect(await codeOf(source.createTask(RIVERA, { ...draft, pointsValue: 101 }, SAM))).toBe(
			'VALIDATION_FAILED'
		);
		expect(
			await codeOf(source.createTask(RIVERA, { ...draft, assigneeId: 'member-noor' }, SAM))
		).toBe('VALIDATION_FAILED');

		const created = await source.createTask(RIVERA, draft, SAM);
		expect(created.title).toBe('Sweep the porch');

		const updated = await source.updateTask(RIVERA, created.id, { ...draft, pointsValue: 9 }, SAM);
		expect(updated.pointsValue).toBe(9);

		await source.archiveTask(RIVERA, created.id, SAM);
		const list = await source.load({ householdId: RIVERA, memberId: SAM });
		expect(list.tasks.some((task) => task.id === created.id)).toBe(false);
		expect(list.archivedTasks.some((task) => task.id === created.id)).toBe(true);
		expect(await codeOf(source.completeTask(RIVERA, created.id, SAM))).toBe('TASK_ARCHIVED');
	});

	it('keeps the dashboard statistics in step with completions and archiving', async () => {
		const tasks = createMockTaskSource();
		const dashboard = createMockDashboardSource();
		const start = await dashboard.load({ householdId: RIVERA });

		await dashboard.toggleTask(RIVERA, 'task-cat', SAM);
		await tasks.archiveTask(RIVERA, 'task-laundry', SAM);
		const after = await dashboard.load({ householdId: RIVERA });

		expect(after.stats.completed).toBe(start.stats.completed + 1);
		expect(after.stats.overdue).toBe(start.stats.overdue - 1);
		expect(after.stats.total).toBe(start.stats.total - 1);
		expect(after.recentActivity[0]).toMatchObject({ taskTitle: 'Feed the cat', points: 2 });
		expect(await codeOf(dashboard.toggleTask(RIVERA, 'task-recycling', SAM))).toBe(
			'OCCURRENCE_IN_FUTURE'
		);
	});
});

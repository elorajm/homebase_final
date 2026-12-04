import type { IsoDate, Member, PointTransaction, Task } from '#lib/domain/types';
import { isOverdue, sortByDueDate } from '#lib/domain/tasks';
import { computeLeaderboard } from '#lib/domain/points';
import type { ActivityItem, ChoreStats, MemberSummary } from './dashboard';

/**
 * Pure functions that turn household records into dashboard sections. They are shared by
 * the mock source today, and a GraphQL source can reuse them on the client or move the
 * same rules into resolvers later.
 */

export function choreStats(tasks: readonly Task[], today: IsoDate): ChoreStats {
	let completed = 0;
	let overdue = 0;
	for (const task of tasks) {
		if (task.completed) completed += 1;
		else if (isOverdue(task, today)) overdue += 1;
	}
	return { total: tasks.length, completed, overdue, pending: tasks.length - completed - overdue };
}

/** Open chores that need attention today: overdue ones first, then those due today. */
export function choresForToday(tasks: readonly Task[], today: IsoDate): Task[] {
	return sortByDueDate(tasks.filter((task) => !task.completed && task.dueDate <= today));
}

/** Open chores due after today, soonest first. */
export function upcomingChores(tasks: readonly Task[], today: IsoDate): Task[] {
	return sortByDueDate(tasks.filter((task) => !task.completed && task.dueDate > today));
}

/**
 * Converts the point ledger into a newest-first activity feed. Rows from the same day keep
 * their ledger order reversed, so the most recently recorded change is listed first.
 */
export function recentActivity(
	transactions: readonly PointTransaction[],
	members: readonly Member[],
	limit: number
): ActivityItem[] {
	const memberById = new Map(members.map((member) => [member.id, member]));
	return [...transactions]
		.reverse()
		.sort((a, b) => (a.occurredOn === b.occurredOn ? 0 : a.occurredOn < b.occurredOn ? 1 : -1))
		.slice(0, limit)
		.map((transaction) => {
			const member = memberById.get(transaction.memberId);
			return {
				id: transaction.id,
				kind: transaction.points < 0 ? 'reopened' : 'completed',
				memberName: member?.displayName ?? 'Former member',
				avatarTone: member?.avatarTone ?? 'stone',
				taskTitle: transaction.taskTitle,
				points: transaction.points,
				occurredOn: transaction.occurredOn
			};
		});
}

/** Members in household order, each with their point total from the ledger. */
export function memberSummaries(
	members: readonly Member[],
	transactions: readonly PointTransaction[]
): MemberSummary[] {
	const points = new Map(
		computeLeaderboard(members, transactions).map((entry) => [entry.memberId, entry.points])
	);
	return members.map((member) => ({ ...member, points: points.get(member.id) ?? 0 }));
}

import type { TaskDraft } from '#lib/domain/drafts';
import type { HouseholdRole, Task } from '#lib/domain/types';
import {
	TaskError,
	canCompleteTask,
	canManageTasks,
	sortByDueDate,
	validateTaskDraft
} from '#lib/domain/tasks';
import { completeMockTask, mockState, reopenMockTask } from '#lib/mock/state';
import { fromSync } from './result';
import type { CompletionResult, ReopenResult, TaskListData, TaskSource } from './tasks';

/**
 * Task management against the shared mock state. It enforces the same role rules the API
 * will (docs/api.md sections 5.5 and 5.6), so the page behaves the way it will once the
 * Supabase-backed source replaces this one.
 */
export function createMockTaskSource(): TaskSource {
	function requireMember(householdId: string, memberId: string): HouseholdRole {
		if (!mockState.householdById(householdId)) throw new TaskError('NOT_FOUND');
		const role = mockState.roleOf(householdId, memberId);
		if (!role) throw new TaskError('NOT_FOUND');
		return role;
	}

	function requireAdmin(householdId: string, memberId: string): void {
		if (!canManageTasks(requireMember(householdId, memberId))) throw new TaskError('FORBIDDEN');
	}

	function requireTask(householdId: string, taskId: string): Task {
		const found = mockState.taskById(taskId);
		if (!found || found.householdId !== householdId) throw new TaskError('NOT_FOUND');
		return found.task;
	}

	function requireCanComplete(householdId: string, taskId: string, memberId: string): Task {
		const role = requireMember(householdId, memberId);
		const task = requireTask(householdId, taskId);
		if (!canCompleteTask(task, role, memberId)) throw new TaskError('FORBIDDEN');
		return task;
	}

	function checkedDraft(householdId: string, draft: TaskDraft): TaskDraft {
		const memberIds = mockState.membersOf(householdId).map((member) => member.id);
		const checked = validateTaskDraft(draft, memberIds);
		if (!checked.ok) {
			const first = Object.values(checked.errors)[0];
			throw new TaskError('VALIDATION_FAILED', first);
		}
		return checked.value;
	}

	return {
		load({ householdId, memberId }): Promise<TaskListData> {
			return fromSync(() => {
				const myRole = requireMember(householdId, memberId);
				const household = mockState.householdById(householdId);
				if (!household) throw new TaskError('NOT_FOUND');
				const all = mockState.allTasksOf(householdId).map((task) => ({ ...task }));
				return {
					today: mockState.today,
					household: { ...household },
					myRole,
					members: mockState.membersOf(householdId).map((member) => ({ ...member })),
					tasks: sortByDueDate(all.filter((task) => !task.archivedOn)),
					archivedTasks: sortByDueDate(all.filter((task) => Boolean(task.archivedOn)))
				};
			});
		},

		createTask(householdId, draft, memberId) {
			return fromSync(() => {
				requireAdmin(householdId, memberId);
				const task: Task = {
					id: mockState.nextId('task'),
					...checkedDraft(householdId, draft),
					completed: false,
					archivedOn: null
				};
				mockState.allTasksOf(householdId).push(task);
				return { ...task };
			});
		},

		updateTask(householdId, taskId, draft, memberId) {
			return fromSync(() => {
				requireAdmin(householdId, memberId);
				const task = requireTask(householdId, taskId);
				if (task.archivedOn) throw new TaskError('TASK_ARCHIVED');
				Object.assign(task, checkedDraft(householdId, draft));
				return { ...task };
			});
		},

		archiveTask(householdId, taskId, memberId) {
			return fromSync(() => {
				requireAdmin(householdId, memberId);
				const task = requireTask(householdId, taskId);
				// Archiving twice is harmless, as in the API.
				task.archivedOn ??= mockState.today;
			});
		},

		completeTask(householdId, taskId, memberId): Promise<CompletionResult> {
			return fromSync(() => {
				const task = requireCanComplete(householdId, taskId, memberId);
				const pointsAwarded = completeMockTask(taskId, memberId);
				return { pointsAwarded, awardedToId: pointsAwarded > 0 ? task.assigneeId : null };
			});
		},

		reopenTask(householdId, taskId, memberId): Promise<ReopenResult> {
			return fromSync(() => {
				requireCanComplete(householdId, taskId, memberId);
				return { pointsReversed: reopenMockTask(taskId, memberId) };
			});
		}
	};
}

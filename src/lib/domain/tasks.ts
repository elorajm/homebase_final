import type { TaskDraft } from './drafts';
import type { ValidationResult } from './household';
import type { HouseholdRole, IsoDate, Task } from './types';

export const TASK_FILTERS = ['all', 'mine', 'upcoming', 'completed'] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number];

export const TASK_FILTER_LABELS: Record<TaskFilter, string> = {
	all: 'All',
	mine: 'Mine',
	upcoming: 'Upcoming',
	completed: 'Completed'
};

/** A task is overdue when it is still open and its due date is before today. */
export function isOverdue(task: Task, today: IsoDate): boolean {
	return !task.completed && task.dueDate < today;
}

/**
 * Selects tasks for a filter.
 * - `mine`: assigned to the current member.
 * - `upcoming`: open and due today or later.
 * - `completed`: marked complete.
 */
export function filterTasks(
	tasks: readonly Task[],
	filter: TaskFilter,
	currentMemberId: string,
	today: IsoDate
): Task[] {
	const selected = tasks.filter((task) => {
		switch (filter) {
			case 'all':
				return true;
			case 'mine':
				return task.assigneeId === currentMemberId;
			case 'upcoming':
				return !task.completed && task.dueDate >= today;
			case 'completed':
				return task.completed;
		}
	});
	return sortByDueDate(selected);
}

/** Sorts tasks by due date, then by title, without changing the input array. */
export function sortByDueDate(tasks: readonly Task[]): Task[] {
	return [...tasks].sort((a, b) => {
		if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
		return a.title.localeCompare(b.title);
	});
}

/*
 * Task rules shared by the forms and the data sources. Limits mirror docs/api.md section 5.5,
 * and the completion rules mirror section 5.6.
 */

export type TaskErrorCode =
	| 'FORBIDDEN'
	| 'NOT_FOUND'
	| 'VALIDATION_FAILED'
	| 'ALREADY_COMPLETED'
	| 'NOT_COMPLETED'
	| 'OCCURRENCE_IN_FUTURE'
	| 'TASK_ARCHIVED';

export const TASK_ERROR_MESSAGES: Record<TaskErrorCode, string> = {
	FORBIDDEN: 'Only the assignee or a household admin can do that.',
	NOT_FOUND: 'That task could not be found.',
	VALIDATION_FAILED: 'Check the highlighted fields and try again.',
	ALREADY_COMPLETED: 'This task is already marked done, so no points were added again.',
	NOT_COMPLETED: 'This task is not marked done, so there is nothing to reopen.',
	OCCURRENCE_IN_FUTURE: 'This task can be completed on its due date, not before.',
	TASK_ARCHIVED: 'This task is archived and can no longer be changed.'
};

export class TaskError extends Error {
	readonly code: TaskErrorCode;

	constructor(code: TaskErrorCode, message = TASK_ERROR_MESSAGES[code]) {
		super(message);
		this.name = 'TaskError';
		this.code = code;
	}
}

export const TASK_TITLE_MAX = 120;
export const TASK_DESCRIPTION_MAX = 2000;
export const TASK_POINTS_MAX = 100;

export type TaskFieldErrors = Partial<
	Record<'title' | 'description' | 'assigneeId' | 'dueDate' | 'pointsValue', string>
>;

/** Trims text fields and checks every field against the API rules. */
export function validateTaskDraft(
	draft: TaskDraft,
	memberIds?: readonly string[]
): ValidationResult<TaskDraft, TaskFieldErrors> {
	const errors: TaskFieldErrors = {};
	const title = draft.title.trim();
	const description = draft.description.trim();

	if (title.length === 0) errors.title = 'Enter a title for the task.';
	else if (title.length > TASK_TITLE_MAX) {
		errors.title = `Titles can be up to ${TASK_TITLE_MAX} characters.`;
	}
	if (description.length > TASK_DESCRIPTION_MAX) {
		errors.description = `Details can be up to ${TASK_DESCRIPTION_MAX} characters.`;
	}
	if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) errors.dueDate = 'Choose a due date.';
	if (
		!Number.isInteger(draft.pointsValue) ||
		draft.pointsValue < 0 ||
		draft.pointsValue > TASK_POINTS_MAX
	) {
		errors.pointsValue = `Enter a whole number of points from 0 to ${TASK_POINTS_MAX}.`;
	}
	if (draft.assigneeId !== null && memberIds && !memberIds.includes(draft.assigneeId)) {
		errors.assigneeId = 'Choose a current member of the household.';
	}

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, value: { ...draft, title, description } };
}

export function isArchived(task: Pick<Task, 'archivedOn'>): boolean {
	return Boolean(task.archivedOn);
}

/** Admins create, edit, assign, and archive tasks. See docs/system.md section 6. */
export function canManageTasks(role: HouseholdRole | undefined): boolean {
	return role === 'admin';
}

/** An admin can complete or reopen any task. A member can only handle tasks assigned to them. */
export function canCompleteTask(
	task: Pick<Task, 'assigneeId'>,
	role: HouseholdRole | undefined,
	memberId: string
): boolean {
	return role === 'admin' || task.assigneeId === memberId;
}

/** Returns why the task cannot be completed today, or `null` when it can. */
export function completionBlocker(
	task: Pick<Task, 'completed' | 'dueDate' | 'archivedOn'>,
	today: IsoDate
): TaskErrorCode | null {
	if (isArchived(task)) return 'TASK_ARCHIVED';
	if (!task.completed && task.dueDate > today) return 'OCCURRENCE_IN_FUTURE';
	return null;
}

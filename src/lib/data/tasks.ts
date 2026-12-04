import type { TaskDraft } from '#lib/domain/drafts';
import type { Household, HouseholdRole, IsoDate, Member, Task } from '#lib/domain/types';

/**
 * The task management data contract. The page and its components depend only on these
 * types and on `TaskSource`, so the mock can be swapped for the Supabase-backed client in
 * `src/lib/data/index.ts` without touching the Svelte files. Failures surface as `TaskError`
 * values with the API's error codes (see `#lib/domain/tasks`).
 */

export interface TaskListData {
	today: IsoDate;
	household: Household;
	myRole: HouseholdRole;
	members: Member[];
	/** Active tasks, sorted by due date. */
	tasks: Task[];
	/** Archived tasks, kept for history and hidden from the default list. */
	archivedTasks: Task[];
}

export interface TaskQuery {
	householdId: string;
	memberId: string;
}

export interface CompletionResult {
	/** 0 when the task is unassigned or worth no points. */
	pointsAwarded: number;
	/** Who received the points, when any were awarded. */
	awardedToId: string | null;
}

export interface ReopenResult {
	pointsReversed: number;
}

export interface TaskSource {
	load(query: TaskQuery): Promise<TaskListData>;
	/** Admin only. */
	createTask(householdId: string, draft: TaskDraft, memberId: string): Promise<Task>;
	/** Admin only. Changing the points does not alter awards already recorded. */
	updateTask(
		householdId: string,
		taskId: string,
		draft: TaskDraft,
		memberId: string
	): Promise<Task>;
	/** Admin only. Archives rather than deletes, so completions and points stay intact. */
	archiveTask(householdId: string, taskId: string, memberId: string): Promise<void>;
	/** Assignee or admin. Awards the task's points to the assignee exactly once per occurrence. */
	completeTask(householdId: string, taskId: string, memberId: string): Promise<CompletionResult>;
	/** Assignee or admin. Reverses the award for the occurrence exactly once. */
	reopenTask(householdId: string, taskId: string, memberId: string): Promise<ReopenResult>;
}

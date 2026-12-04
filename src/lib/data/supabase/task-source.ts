import type { TaskDraft } from '#lib/domain/drafts';
import { sortByDueDate, TaskError, validateTaskDraft } from '#lib/domain/tasks';
import type { HouseholdRole, Member, Task } from '#lib/domain/types';
import type { Database, HomeBaseSupabaseClient, TaskCardRow } from '#lib/supabase/database';
import type { CompletionResult, ReopenResult, TaskListData, TaskSource } from '../tasks';
import { task as unwrap } from './errors';
import { toHousehold, toMember, toTask, todayIn } from './mappers';

/**
 * Task management against Supabase. Admin-only writes are enforced by row-level security,
 * and completions go through the database functions that award and reverse points
 * atomically (docs/database.md section 7).
 */
export function createSupabaseTaskSource(client: HomeBaseSupabaseClient): TaskSource {
	async function householdAndRole(householdId: string, memberId: string) {
		const [householdRow, memberRows] = await Promise.all([
			client.from('households').select('*').eq('id', householdId).single(),
			client
				.from('household_members')
				.select('user_id, role, joined_at')
				.eq('household_id', householdId)
				.order('joined_at', { ascending: true })
		]);
		const household = toHousehold(unwrap(householdRow));
		const rows = unwrap(memberRows);
		const myRole: HouseholdRole | undefined = rows.find((row) => row.user_id === memberId)?.role;
		if (!myRole) throw new TaskError('NOT_FOUND');
		const ids = rows.map((row) => row.user_id);
		const profiles = ids.length
			? unwrap(await client.from('profiles').select('id, display_name').in('id', ids))
			: [];
		const byId = new Map(profiles.map((profile) => [profile.id, profile]));
		const members: Member[] = rows.map((row) =>
			toMember(row.user_id, row.role, byId.get(row.user_id))
		);
		return { household, myRole, members };
	}

	async function cards(householdId: string, taskId?: string): Promise<TaskCardRow[]> {
		const rows: TaskCardRow[] = unwrap(
			await client.rpc('task_cards', { p_household_id: householdId, p_task_id: taskId })
		);
		return rows;
	}

	async function currentCard(householdId: string, taskId: string): Promise<TaskCardRow> {
		const [card] = await cards(householdId, taskId);
		if (!card) throw new TaskError('NOT_FOUND');
		if (card.archived_at) throw new TaskError('TASK_ARCHIVED');
		if (!card.occurrence_date) throw new TaskError('NOT_COMPLETED');
		return card;
	}

	function toRow(draft: TaskDraft) {
		return {
			title: draft.title,
			description: draft.description === '' ? null : draft.description,
			assignee_id: draft.assigneeId,
			priority: draft.priority,
			points_value: draft.pointsValue,
			recurrence: draft.recurrence,
			due_date: draft.dueDate
		};
	}

	function checked(draft: TaskDraft, members: readonly Member[]): TaskDraft {
		const result = validateTaskDraft(
			draft,
			members.map((member) => member.id)
		);
		if (!result.ok) {
			throw new TaskError('VALIDATION_FAILED', Object.values(result.errors)[0]);
		}
		return result.value;
	}

	return {
		async load({ householdId, memberId }): Promise<TaskListData> {
			const [{ household, myRole, members }, rows] = await Promise.all([
				householdAndRole(householdId, memberId),
				cards(householdId)
			]);
			const all: Task[] = rows.map((row) => toTask(row, household.timeZone));
			return {
				today: todayIn(household.timeZone),
				household,
				myRole,
				members,
				tasks: sortByDueDate(all.filter((item) => !item.archivedOn)),
				archivedTasks: sortByDueDate(all.filter((item) => Boolean(item.archivedOn)))
			};
		},

		async createTask(householdId, draft, memberId) {
			const { household, members } = await householdAndRole(householdId, memberId);
			const value = checked(draft, members);
			const payload: Database['public']['Tables']['tasks']['Insert'] = {
				household_id: householdId,
				created_by: memberId,
				...toRow(value)
			};
			const [inserted] = unwrap(await client.from('tasks').insert(payload).select('id'));
			if (!inserted) throw new TaskError('FORBIDDEN');
			const [card] = await cards(householdId, inserted.id);
			if (!card) throw new TaskError('NOT_FOUND');
			return toTask(card, household.timeZone);
		},

		async updateTask(householdId, taskId, draft, memberId) {
			const { household, members } = await householdAndRole(householdId, memberId);
			const value = checked(draft, members);
			const rows = unwrap(
				await client
					.from('tasks')
					.update(toRow(value))
					.eq('id', taskId)
					.eq('household_id', householdId)
					.is('archived_at', null)
					.select('id')
			);
			// Row-level security hides the row from members instead of raising.
			if (rows.length === 0) throw new TaskError('FORBIDDEN');
			const [card] = await cards(householdId, taskId);
			if (!card) throw new TaskError('NOT_FOUND');
			return toTask(card, household.timeZone);
		},

		async archiveTask(householdId, taskId, memberId) {
			void memberId;
			const rows = unwrap(
				await client
					.from('tasks')
					.update({ archived_at: new Date().toISOString() })
					.eq('id', taskId)
					.eq('household_id', householdId)
					.is('archived_at', null)
					.select('id')
			);
			if (rows.length === 0) throw new TaskError('FORBIDDEN');
		},

		async completeTask(householdId, taskId, memberId): Promise<CompletionResult> {
			void memberId;
			const card = await currentCard(householdId, taskId);
			if (card.completed) throw new TaskError('ALREADY_COMPLETED');
			const [result] = unwrap(
				await client.rpc('complete_task_occurrence', {
					p_household_id: householdId,
					p_task_id: taskId,
					p_occurrence_date: card.occurrence_date as string
				})
			);
			return {
				pointsAwarded: result?.points_awarded ?? 0,
				awardedToId: result && result.points_awarded > 0 ? result.assignee_id : null
			};
		},

		async reopenTask(householdId, taskId, memberId): Promise<ReopenResult> {
			void memberId;
			const card = await currentCard(householdId, taskId);
			if (!card.completed) throw new TaskError('NOT_COMPLETED');
			const reversed = unwrap(
				await client.rpc('reopen_task_occurrence', {
					p_household_id: householdId,
					p_task_id: taskId,
					p_occurrence_date: card.occurrence_date as string
				})
			);
			return { pointsReversed: reversed };
		}
	};
}

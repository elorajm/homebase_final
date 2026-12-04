import type { PointTransaction, Task } from '#lib/domain/types';
import type {
	CalendarEventRangeRow,
	HomeBaseSupabaseClient,
	TaskCardRow
} from '#lib/supabase/database';
import { addDays } from '#lib/domain/dates';
import type { DashboardData, DashboardQuery, DashboardSource } from '../dashboard';
import {
	choreStats,
	choresForToday,
	memberSummaries,
	recentActivity,
	upcomingChores
} from '../dashboard-selectors';
import { household as unwrap } from './errors';
import { toEvent, toHousehold, toMember, toTask, toTransaction, todayIn } from './mappers';
import { createSupabaseTaskSource } from './task-source';

const UPCOMING_LIMIT = 5;
const ACTIVITY_LIMIT = 6;
const EVENT_LIMIT = 4;
const EVENT_DAYS = 30;

/** The dashboard against Supabase. Toggles go through the task source and its database rules. */
export function createSupabaseDashboardSource(client: HomeBaseSupabaseClient): DashboardSource {
	const tasks = createSupabaseTaskSource(client);

	return {
		async load(query: DashboardQuery): Promise<DashboardData> {
			const [householdRow, memberRows, cards, ledger] = await Promise.all([
				client.from('households').select('*').eq('id', query.householdId).single(),
				client
					.from('household_members')
					.select('user_id, role, joined_at')
					.eq('household_id', query.householdId)
					.order('joined_at', { ascending: true }),
				client.rpc('task_cards', { p_household_id: query.householdId }),
				client
					.from('point_ledger')
					.select('*')
					.eq('household_id', query.householdId)
					.order('created_at', { ascending: false })
			]);
			const household = toHousehold(unwrap(householdRow));
			const rows = unwrap(memberRows);
			const ids = rows.map((row) => row.user_id);
			const profiles = ids.length
				? unwrap(await client.from('profiles').select('id, display_name').in('id', ids))
				: [];
			const byId = new Map(profiles.map((profile) => [profile.id, profile]));
			const members = rows.map((row) => toMember(row.user_id, row.role, byId.get(row.user_id)));

			const today = todayIn(household.timeZone);
			const eventRows = unwrap(
				await client.rpc('calendar_events_in_range', {
					p_household_id: query.householdId,
					p_from: today,
					p_to: addDays(today, EVENT_DAYS)
				})
			) as CalendarEventRangeRow[];
			const active: Task[] = (unwrap(cards) as TaskCardRow[])
				.map((card) => toTask(card, household.timeZone))
				.filter((item) => !item.archivedOn);
			const transactions: PointTransaction[] = unwrap(ledger).map((row) =>
				toTransaction(row, household.timeZone)
			);
			const upcoming = upcomingChores(active, today);

			return {
				today,
				household,
				members: memberSummaries(members, transactions),
				stats: choreStats(active, today),
				todaysChores: choresForToday(active, today),
				upcomingChores: upcoming.slice(0, UPCOMING_LIMIT),
				upcomingRemaining: Math.max(0, upcoming.length - UPCOMING_LIMIT),
				upcomingEvents: eventRows.slice(0, EVENT_LIMIT).map(toEvent),
				// The ledger is newest first; the selector keeps that order for same-day rows.
				recentActivity: recentActivity([...transactions].reverse(), members, ACTIVITY_LIMIT)
			};
		},

		async toggleTask(householdId, taskId, actingMemberId) {
			const [card] = unwrap(
				await client.rpc('task_cards', { p_household_id: householdId, p_task_id: taskId })
			);
			if (card?.completed) await tasks.reopenTask(householdId, taskId, actingMemberId);
			else await tasks.completeTask(householdId, taskId, actingMemberId);
		}
	};
}

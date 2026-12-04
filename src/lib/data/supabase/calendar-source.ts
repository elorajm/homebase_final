import type { EventDraft } from '#lib/domain/drafts';
import { CalendarError, validateEventDraft } from '#lib/domain/calendar';
import type { HouseholdRole, Member } from '#lib/domain/types';
import type {
	CalendarEventRangeRow,
	HomeBaseSupabaseClient,
	TaskOccurrenceRow
} from '#lib/supabase/database';
import { addDays } from '#lib/domain/dates';
import type { CalendarData, CalendarQuery, CalendarSource } from '../calendar';
import { calendar as unwrap } from './errors';
import { toChore, toEvent, toHousehold, toMember, todayIn } from './mappers';

const UPCOMING_DAYS = 60;
const UPCOMING_LIMIT = 6;

/**
 * The calendar against Supabase. Dates and clock times are converted to and from the
 * household's time zone inside the database (`save_calendar_event`, `calendar_events_in_range`),
 * so the browser's own time zone never shifts an event to another day. Row-level security
 * decides who can read, change, or delete (docs/database.md section 10).
 */
export function createSupabaseCalendarSource(client: HomeBaseSupabaseClient): CalendarSource {
	async function membersAndRole(householdId: string, memberId: string) {
		const rows = unwrap(
			await client
				.from('household_members')
				.select('user_id, role, joined_at')
				.eq('household_id', householdId)
				.order('joined_at', { ascending: true })
		);
		const myRole: HouseholdRole | undefined = rows.find((row) => row.user_id === memberId)?.role;
		if (!myRole) throw new CalendarError('NOT_FOUND');
		const ids = rows.map((row) => row.user_id);
		const profiles = ids.length
			? unwrap(await client.from('profiles').select('id, display_name').in('id', ids))
			: [];
		const byId = new Map(profiles.map((profile) => [profile.id, profile]));
		const members: Member[] = rows.map((row) =>
			toMember(row.user_id, row.role, byId.get(row.user_id))
		);
		return { myRole, members };
	}

	async function eventById(householdId: string, eventId: string, date: string) {
		const rows = unwrap(
			await client.rpc('calendar_events_in_range', {
				p_household_id: householdId,
				p_from: date,
				p_to: date
			})
		) as CalendarEventRangeRow[];
		const row = rows.find((candidate) => candidate.id === eventId);
		if (!row) throw new CalendarError('NOT_FOUND');
		return toEvent(row);
	}

	async function save(householdId: string, draft: EventDraft, eventId: string | null) {
		const checked = validateEventDraft(draft);
		if (!checked.ok) {
			throw new CalendarError('VALIDATION_FAILED', Object.values(checked.errors)[0]);
		}
		const value = checked.value;
		const allDay = value.startTime === null || value.endTime === null;
		const id = unwrap(
			await client.rpc('save_calendar_event', {
				p_household_id: householdId,
				p_title: value.title,
				p_date: value.date,
				p_all_day: allDay,
				p_start_time: allDay ? undefined : (value.startTime ?? undefined),
				p_end_time: allDay ? undefined : (value.endTime ?? undefined),
				p_description: value.description === '' ? undefined : value.description,
				p_location: value.location === '' ? undefined : value.location,
				p_assignee_id: value.assigneeId ?? undefined,
				p_event_id: eventId ?? undefined
			})
		);
		return eventById(householdId, id, value.date);
	}

	return {
		async load({ householdId, memberId, from, to }: CalendarQuery): Promise<CalendarData> {
			const householdRow = unwrap(
				await client.from('households').select('*').eq('id', householdId).single()
			);
			const household = toHousehold(householdRow);
			const today = todayIn(household.timeZone);
			const [{ myRole, members }, events, chores, upcoming] = await Promise.all([
				membersAndRole(householdId, memberId),
				client.rpc('calendar_events_in_range', {
					p_household_id: householdId,
					p_from: from,
					p_to: to
				}),
				client.rpc('task_occurrences', { p_household_id: householdId, p_from: from, p_to: to }),
				client.rpc('calendar_events_in_range', {
					p_household_id: householdId,
					p_from: today,
					p_to: addDays(today, UPCOMING_DAYS)
				})
			]);
			return {
				today,
				household,
				myRole,
				members,
				events: (unwrap(events) as CalendarEventRangeRow[]).map(toEvent),
				chores: (unwrap(chores) as TaskOccurrenceRow[]).map(toChore),
				upcoming: (unwrap(upcoming) as CalendarEventRangeRow[])
					.slice(0, UPCOMING_LIMIT)
					.map(toEvent)
			};
		},

		createEvent(householdId, draft, memberId) {
			void memberId;
			return save(householdId, draft, null);
		},

		updateEvent(householdId, eventId, draft, memberId) {
			void memberId;
			return save(householdId, draft, eventId);
		},

		async deleteEvent(householdId, eventId, memberId) {
			void memberId;
			// The delete policy hides events the caller may not remove, so zero rows means forbidden.
			const rows = unwrap(
				await client
					.from('calendar_events')
					.delete()
					.eq('id', eventId)
					.eq('household_id', householdId)
					.select('id')
			);
			if (rows.length === 0) throw new CalendarError('FORBIDDEN');
		}
	};
}

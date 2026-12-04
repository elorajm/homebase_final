import type { EventDraft } from './drafts';
import { isIsoDate } from './dates';
import type { ValidationResult } from './household';
import type { CalendarEvent, HouseholdRole, IsoDate, ScheduledChore, Task } from './types';

/** Orders events by date, then by start time. All-day events come first on their date. */
export function sortEvents(events: readonly CalendarEvent[]): CalendarEvent[] {
	return [...events].sort((a, b) => {
		if (a.date !== b.date) return a.date < b.date ? -1 : 1;
		const aStart = a.startTime ?? '';
		const bStart = b.startTime ?? '';
		if (aStart === bStart) return a.title.localeCompare(b.title);
		return aStart < bStart ? -1 : 1;
	});
}

/** Returns the events on a single date, in display order. */
export function eventsOn(events: readonly CalendarEvent[], date: IsoDate): CalendarEvent[] {
	return sortEvents(events.filter((event) => event.date === date));
}

/** Returns events on or after `fromDate`, in display order, limited to `limit` entries. */
export function upcomingEvents(
	events: readonly CalendarEvent[],
	fromDate: IsoDate,
	limit: number
): CalendarEvent[] {
	return sortEvents(events.filter((event) => event.date >= fromDate)).slice(0, limit);
}

/** Returns the tasks whose due date is `date`, open tasks first, then by title. */
export function tasksDueOn(tasks: readonly Task[], date: IsoDate): Task[] {
	return tasks
		.filter((task) => task.dueDate === date)
		.sort((a, b) => {
			if (a.completed !== b.completed) return a.completed ? 1 : -1;
			return a.title.localeCompare(b.title);
		});
}

/** Returns the chore occurrences on `date`, open ones first, then by title. */
export function choresOn(chores: readonly ScheduledChore[], date: IsoDate): ScheduledChore[] {
	return chores
		.filter((chore) => chore.date === date)
		.sort((a, b) => {
			if (a.completed !== b.completed) return a.completed ? 1 : -1;
			return a.title.localeCompare(b.title);
		});
}

/** Open chore occurrences on or after `fromDate`, soonest first, limited to `limit` entries. */
export function upcomingChores(
	chores: readonly ScheduledChore[],
	fromDate: IsoDate,
	limit: number
): ScheduledChore[] {
	return chores
		.filter((chore) => chore.date >= fromDate && !chore.completed)
		.sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title) : a.date < b.date ? -1 : 1))
		.slice(0, limit);
}

/**
 * Expands the tasks the sample preview knows into chore occurrences inside a date range.
 * Only the due date is used; the database expands recurring schedules for the real sources.
 */
export function choresFromTasks(
	tasks: readonly Task[],
	from: IsoDate,
	to: IsoDate
): ScheduledChore[] {
	return tasks
		.filter((task) => !task.archivedOn && task.dueDate >= from && task.dueDate <= to)
		.map((task) => ({
			taskId: task.id,
			title: task.title,
			date: task.dueDate,
			completed: task.completed,
			assigneeId: task.assigneeId,
			pointsValue: task.pointsValue,
			recurrence: task.recurrence
		}));
}

/** Any member may add events. Only the creator or an admin may change or delete one. */
export function canEditEvent(
	event: Pick<CalendarEvent, 'createdBy'>,
	role: HouseholdRole | undefined,
	memberId: string
): boolean {
	if (!role) return false;
	return role === 'admin' || event.createdBy === memberId;
}

export type CalendarErrorCode = 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_FAILED';

export const CALENDAR_ERROR_MESSAGES: Record<CalendarErrorCode, string> = {
	FORBIDDEN: 'Only the person who added this event or a household admin can change it.',
	NOT_FOUND: 'That event could not be found. It may have been deleted.',
	VALIDATION_FAILED: 'Check the highlighted fields and try again.'
};

export class CalendarError extends Error {
	readonly code: CalendarErrorCode;

	constructor(code: CalendarErrorCode, message = CALENDAR_ERROR_MESSAGES[code]) {
		super(message);
		this.name = 'CalendarError';
		this.code = code;
	}
}

export const EVENT_TITLE_MAX = 120;
export const EVENT_LOCATION_MAX = 120;
export const EVENT_DESCRIPTION_MAX = 2000;

export type EventFieldErrors = Partial<
	Record<'title' | 'date' | 'time' | 'location' | 'description' | 'assigneeId', string>
>;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Validates an event before it is saved. A timed event needs both times; an end time at or
 * before the start time means the event runs past midnight into the next day.
 */
export function validateEventDraft(
	draft: EventDraft,
	memberIds?: readonly string[]
): ValidationResult<EventDraft, EventFieldErrors> {
	const errors: EventFieldErrors = {};
	const title = draft.title.trim();
	const location = draft.location.trim();
	const description = draft.description.trim();
	const allDay = draft.startTime === null && draft.endTime === null;

	if (title.length === 0) errors.title = 'Enter a title for the event.';
	else if (title.length > EVENT_TITLE_MAX) {
		errors.title = `Titles can be up to ${EVENT_TITLE_MAX} characters.`;
	}
	if (!isIsoDate(draft.date)) errors.date = 'Choose a date.';
	if (!allDay) {
		if (
			draft.startTime === null ||
			draft.endTime === null ||
			!TIME_PATTERN.test(draft.startTime) ||
			!TIME_PATTERN.test(draft.endTime)
		) {
			errors.time = 'Choose a start time and an end time.';
		}
	}
	if (location.length > EVENT_LOCATION_MAX) {
		errors.location = `Locations can be up to ${EVENT_LOCATION_MAX} characters.`;
	}
	if (description.length > EVENT_DESCRIPTION_MAX) {
		errors.description = `Notes can be up to ${EVENT_DESCRIPTION_MAX} characters.`;
	}
	if (draft.assigneeId !== null && memberIds && !memberIds.includes(draft.assigneeId)) {
		errors.assigneeId = 'Choose a current member of the household.';
	}

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, value: { ...draft, title, location, description } };
}

/** True when a timed event's end time is at or before its start, so it ends the next day. */
export function endsNextDay(draft: Pick<EventDraft, 'startTime' | 'endTime'>): boolean {
	return draft.startTime !== null && draft.endTime !== null && draft.endTime <= draft.startTime;
}

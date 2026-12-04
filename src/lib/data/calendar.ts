import type { EventDraft } from '#lib/domain/drafts';
import type {
	CalendarEvent,
	Household,
	HouseholdRole,
	IsoDate,
	Member,
	ScheduledChore
} from '#lib/domain/types';

export interface CalendarQuery {
	householdId: string;
	memberId: string;
	/** First date to load, inclusive. */
	from: IsoDate;
	/** Last date to load, inclusive. */
	to: IsoDate;
}

/** What the calendar page needs for one visible range. */
export interface CalendarData {
	/** Today in the household's time zone. */
	today: IsoDate;
	household: Household;
	myRole: HouseholdRole;
	members: Member[];
	/** Events whose date falls inside the requested range, in display order. */
	events: CalendarEvent[];
	/** Every chore occurrence inside the range, including each date of a recurring chore. */
	chores: ScheduledChore[];
	/** The next events from today onwards, regardless of the visible range. */
	upcoming: CalendarEvent[];
}

export interface CalendarSource {
	load(query: CalendarQuery): Promise<CalendarData>;
	/** Any member. The event belongs to the household and records who added it. */
	createEvent(householdId: string, draft: EventDraft, memberId: string): Promise<CalendarEvent>;
	/** The creator or an admin. */
	updateEvent(
		householdId: string,
		eventId: string,
		draft: EventDraft,
		memberId: string
	): Promise<CalendarEvent>;
	/** The creator or an admin. */
	deleteEvent(householdId: string, eventId: string, memberId: string): Promise<void>;
}

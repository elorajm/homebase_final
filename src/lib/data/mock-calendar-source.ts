import type { EventDraft } from '#lib/domain/drafts';
import {
	CalendarError,
	canEditEvent,
	choresFromTasks,
	sortEvents,
	upcomingEvents,
	validateEventDraft
} from '#lib/domain/calendar';
import type { CalendarEvent, HouseholdRole } from '#lib/domain/types';
import { mockState } from '#lib/mock/state';
import type { CalendarData, CalendarSource } from './calendar';
import { fromSync } from './result';

const UPCOMING_LIMIT = 6;

/**
 * The calendar against the shared mock state. It applies the same rules as the database:
 * members read and add; only the creator or an admin changes or deletes. Sample events belong
 * to the sample household, and the preview's "today" is fixed, so the screens stay predictable.
 */
export function createMockCalendarSource(): CalendarSource {
	function requireMember(householdId: string, memberId: string): HouseholdRole {
		if (!mockState.householdById(householdId)) throw new CalendarError('NOT_FOUND');
		const role = mockState.roleOf(householdId, memberId);
		if (!role) throw new CalendarError('NOT_FOUND');
		return role;
	}

	function eventsOf(householdId: string): CalendarEvent[] {
		return householdId === mockState.activeHouseholdId ? mockState.events : [];
	}

	function checkedDraft(householdId: string, draft: EventDraft): EventDraft {
		const memberIds = mockState.membersOf(householdId).map((member) => member.id);
		const checked = validateEventDraft(draft, memberIds);
		if (!checked.ok) {
			throw new CalendarError('VALIDATION_FAILED', Object.values(checked.errors)[0]);
		}
		return checked.value;
	}

	function requireEditable(householdId: string, eventId: string, memberId: string): CalendarEvent {
		const role = requireMember(householdId, memberId);
		const event = eventsOf(householdId).find((candidate) => candidate.id === eventId);
		if (!event) throw new CalendarError('NOT_FOUND');
		if (!canEditEvent(event, role, memberId)) throw new CalendarError('FORBIDDEN');
		return event;
	}

	return {
		load({ householdId, memberId, from, to }): Promise<CalendarData> {
			return fromSync(() => {
				const myRole = requireMember(householdId, memberId);
				const household = mockState.householdById(householdId);
				if (!household) throw new CalendarError('NOT_FOUND');
				const all = eventsOf(householdId);
				return {
					today: mockState.today,
					household: { ...household },
					myRole,
					members: mockState.membersOf(householdId).map((member) => ({ ...member })),
					events: sortEvents(all.filter((event) => event.date >= from && event.date <= to)).map(
						(event) => ({ ...event })
					),
					chores: choresFromTasks(mockState.allTasksOf(householdId), from, to),
					upcoming: upcomingEvents(all, mockState.today, UPCOMING_LIMIT).map((event) => ({
						...event
					}))
				};
			});
		},

		createEvent(householdId, draft, memberId) {
			return fromSync(() => {
				requireMember(householdId, memberId);
				const value = checkedDraft(householdId, draft);
				const event: CalendarEvent = {
					...value,
					id: mockState.nextId('event'),
					createdBy: memberId
				};
				if (householdId !== mockState.activeHouseholdId) throw new CalendarError('NOT_FOUND');
				mockState.events = [...mockState.events, event];
				return { ...event };
			});
		},

		updateEvent(householdId, eventId, draft, memberId) {
			return fromSync(() => {
				const existing = requireEditable(householdId, eventId, memberId);
				const value = checkedDraft(householdId, draft);
				const updated: CalendarEvent = { ...existing, ...value };
				mockState.events = mockState.events.map((event) =>
					event.id === eventId ? updated : event
				);
				return { ...updated };
			});
		},

		deleteEvent(householdId, eventId, memberId) {
			return fromSync(() => {
				requireEditable(householdId, eventId, memberId);
				mockState.events = mockState.events.filter((event) => event.id !== eventId);
			});
		}
	};
}

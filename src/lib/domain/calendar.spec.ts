import { describe, expect, it } from 'vitest';
import { SAMPLE_EVENTS, SAMPLE_TASKS } from '#lib/mock/sample-data';
import {
	canEditEvent,
	choresFromTasks,
	choresOn,
	endsNextDay,
	eventsOn,
	tasksDueOn,
	upcomingChores,
	upcomingEvents,
	validateEventDraft
} from './calendar';
import { shiftMonth } from './dates';

describe('event validation', () => {
	const base = {
		title: ' Dentist ',
		date: '2026-11-20',
		startTime: '15:00',
		endTime: '15:45',
		location: ' Maple Dental ',
		description: '',
		assigneeId: null
	};

	it('trims text and accepts a timed event', () => {
		const result = validateEventDraft(base, ['m1']);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.value.title).toBe('Dentist');
			expect(result.value.location).toBe('Maple Dental');
		}
	});

	it('accepts an all-day event without times', () => {
		expect(validateEventDraft({ ...base, startTime: null, endTime: null }).ok).toBe(true);
	});

	it('rejects a missing title, an invalid date, half-specified times, and unknown assignees', () => {
		const result = validateEventDraft(
			{ ...base, title: '  ', date: '2026-02-30', endTime: null, assigneeId: 'ghost' },
			['m1']
		);
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(Object.keys(result.errors).sort()).toEqual(['assigneeId', 'date', 'time', 'title']);
		}
	});

	it('treats an end time at or before the start as ending the next day', () => {
		expect(endsNextDay({ startTime: '23:00', endTime: '01:00' })).toBe(true);
		expect(endsNextDay({ startTime: '09:00', endTime: '09:00' })).toBe(true);
		expect(endsNextDay({ startTime: '09:00', endTime: '10:00' })).toBe(false);
		expect(endsNextDay({ startTime: null, endTime: null })).toBe(false);
		expect(validateEventDraft({ ...base, startTime: '23:00', endTime: '01:00' }).ok).toBe(true);
	});
});

describe('chores and permissions', () => {
	it('expands tasks into chore occurrences inside a range and sorts open ones first', () => {
		const chores = choresFromTasks(SAMPLE_TASKS, '2026-11-01', '2026-11-30');
		expect(chores.length).toBeGreaterThan(0);
		expect(chores.every((chore) => chore.date >= '2026-11-01' && chore.date <= '2026-11-30')).toBe(
			true
		);
		const date = chores[0]?.date ?? '2026-11-20';
		const onDate = choresOn(chores, date);
		const firstDone = onDate.findIndex((chore) => chore.completed);
		const lastOpen = onDate.map((chore) => chore.completed).lastIndexOf(false);
		expect(firstDone === -1 || lastOpen < firstDone).toBe(true);
		expect(upcomingChores(chores, '2026-11-20', 2).every((chore) => !chore.completed)).toBe(true);
	});

	it('lets the creator or an admin edit an event, and nobody else', () => {
		const event = { createdBy: 'alex' };
		expect(canEditEvent(event, 'member', 'alex')).toBe(true);
		expect(canEditEvent(event, 'admin', 'sam')).toBe(true);
		expect(canEditEvent(event, 'member', 'sam')).toBe(false);
		expect(canEditEvent(event, undefined, 'alex')).toBe(false);
	});
});

describe('shiftMonth', () => {
	it('moves forward and backward across year boundaries', () => {
		expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2026, month: 12 });
		expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
		expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
		expect(shiftMonth(2026, 11, 0)).toEqual({ year: 2026, month: 11 });
	});
});

describe('calendar helpers', () => {
	it('returns the events on a date', () => {
		const onDate = eventsOn(SAMPLE_EVENTS, '2026-11-20');

		expect(onDate.map((event) => event.id)).toEqual(['event-conference']);
	});

	it('returns upcoming events from a date, earliest first, up to the limit', () => {
		const upcoming = upcomingEvents(SAMPLE_EVENTS, '2026-11-20', 3);

		expect(upcoming.map((event) => event.id)).toEqual([
			'event-conference',
			'event-soccer',
			'event-dinner'
		]);
	});

	it('returns tasks due on a date with open tasks before completed ones', () => {
		const due = tasksDueOn(SAMPLE_TASKS, '2026-11-20');

		expect(due.map((task) => task.id)).toEqual([
			'task-dishwasher',
			'task-cat',
			'task-plants',
			'task-vacuum'
		]);
		expect(due.at(-1)?.completed).toBe(true);
	});
});

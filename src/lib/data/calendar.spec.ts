import { beforeEach, describe, expect, it } from 'vitest';
import { mockState } from '#lib/mock/state';
import {
	SAMPLE_ACTIVE_HOUSEHOLD_ID,
	SAMPLE_CURRENT_USER,
	SAMPLE_EVENTS,
	SAMPLE_TODAY
} from '#lib/mock/sample-data';
import { createMockCalendarSource } from './mock-calendar-source';

const household = SAMPLE_ACTIVE_HOUSEHOLD_ID;
const admin = SAMPLE_CURRENT_USER.id;

function memberOtherThan(...ids: string[]): string {
	const other = mockState.membersOf(household).find((member) => !ids.includes(member.id));
	if (!other) throw new Error('sample household needs more members');
	return other.id;
}

const draft = {
	title: 'Piano lesson',
	date: '2026-11-21',
	startTime: '16:00',
	endTime: '16:30',
	location: '',
	description: '',
	assigneeId: null
};

describe('mock calendar source', () => {
	beforeEach(() => mockState.reset());

	it('loads only the events and chores inside the requested range', async () => {
		const source = createMockCalendarSource();
		const data = await source.load({
			householdId: household,
			memberId: admin,
			from: '2026-11-20',
			to: '2026-11-22'
		});
		expect(data.today).toBe(SAMPLE_TODAY);
		expect(data.events.map((event) => event.date)).toEqual([
			'2026-11-20',
			'2026-11-21',
			'2026-11-22'
		]);
		expect(
			data.chores.every((chore) => chore.date >= '2026-11-20' && chore.date <= '2026-11-22')
		).toBe(true);
		expect(data.upcoming.length).toBeGreaterThan(0);
		expect(data.upcoming.every((event) => event.date >= SAMPLE_TODAY)).toBe(true);
	});

	it('refuses non-members and unknown households', async () => {
		const source = createMockCalendarSource();
		await expect(
			source.load({
				householdId: household,
				memberId: 'stranger',
				from: '2026-11-01',
				to: '2026-11-30'
			})
		).rejects.toMatchObject({ code: 'NOT_FOUND' });
		await expect(source.createEvent('nope', draft, admin)).rejects.toMatchObject({
			code: 'NOT_FOUND'
		});
	});

	it('creates, edits, and deletes an event, and persists it in the shared state', async () => {
		const source = createMockCalendarSource();
		const created = await source.createEvent(household, draft, admin);
		expect(created.id).toBeTruthy();
		expect(created.createdBy).toBe(admin);
		expect(mockState.events.some((event) => event.id === created.id)).toBe(true);

		const updated = await source.updateEvent(
			household,
			created.id,
			{ ...draft, title: 'Piano recital', startTime: null, endTime: null },
			admin
		);
		expect(updated.title).toBe('Piano recital');
		expect(updated.startTime).toBeNull();

		await source.deleteEvent(household, created.id, admin);
		expect(mockState.events.some((event) => event.id === created.id)).toBe(false);
		expect(mockState.events).toHaveLength(SAMPLE_EVENTS.length);
	});

	it('rejects invalid drafts with the first field message', async () => {
		const source = createMockCalendarSource();
		await expect(
			source.createEvent(household, { ...draft, title: '' }, admin)
		).rejects.toMatchObject({ code: 'VALIDATION_FAILED', message: 'Enter a title for the event.' });
	});

	it('lets only the creator or an admin change an event', async () => {
		const source = createMockCalendarSource();
		const member = memberOtherThan(admin);
		const other = memberOtherThan(admin, member);
		const theirs = await source.createEvent(household, draft, member);

		// The other member neither created the event nor is an admin.
		await expect(
			source.updateEvent(household, theirs.id, { ...draft, title: 'Hijacked' }, other)
		).rejects.toMatchObject({ code: 'FORBIDDEN' });
		await expect(source.deleteEvent(household, theirs.id, other)).rejects.toMatchObject({
			code: 'FORBIDDEN'
		});
		// The creator can change it, and the admin can delete it.
		await expect(
			source.updateEvent(household, theirs.id, { ...draft, title: 'Mine' }, member)
		).resolves.toMatchObject({ title: 'Mine' });
		await expect(source.deleteEvent(household, theirs.id, admin)).resolves.toBeUndefined();
	});
});

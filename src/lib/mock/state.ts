import type {
	CalendarEvent,
	Household,
	IsoDate,
	Member,
	PointTransaction,
	Task
} from '#lib/domain/types';
import {
	SAMPLE_ACTIVE_HOUSEHOLD,
	SAMPLE_EVENTS,
	SAMPLE_MEMBERS,
	SAMPLE_POINT_TRANSACTIONS,
	SAMPLE_TASKS,
	SAMPLE_TODAY
} from './sample-data';

/**
 * The single in-memory copy of the preview household. Mock data sources read from and
 * write to this object, so a change made on one page is visible on every page that uses
 * a mock source. Nothing is persisted; reloading the browser restores the sample data.
 *
 * On the server this module is shared between requests, so only client-side actions
 * (such as ticking a chore) should change it. Loads never write to it.
 */
export interface MockHouseholdState {
	today: IsoDate;
	household: Household;
	members: Member[];
	tasks: Task[];
	events: CalendarEvent[];
	transactions: PointTransaction[];
}

function freshState(): MockHouseholdState {
	return {
		today: SAMPLE_TODAY,
		household: { ...SAMPLE_ACTIVE_HOUSEHOLD },
		members: SAMPLE_MEMBERS.map((member) => ({ ...member })),
		tasks: SAMPLE_TASKS.map((task) => ({ ...task })),
		events: SAMPLE_EVENTS.map((event) => ({ ...event })),
		transactions: SAMPLE_POINT_TRANSACTIONS.map((transaction) => ({ ...transaction }))
	};
}

export const mockState: MockHouseholdState = freshState();

let nextPreviewId = 1;

/** Restores the sample data. Tests use this between cases. */
export function resetMockState(): void {
	Object.assign(mockState, freshState());
	nextPreviewId = 1;
}

/**
 * Flips a chore between open and done and records the matching point award or reversal,
 * mirroring the atomic completion rule in docs/database.md.
 */
export function toggleMockTask(taskId: string, actingMemberId: string): void {
	const task = mockState.tasks.find((candidate) => candidate.id === taskId);
	if (!task) throw new Error(`Chore ${taskId} was not found.`);

	task.completed = !task.completed;
	mockState.transactions.push({
		id: `preview-pt-${nextPreviewId++}`,
		memberId: task.assigneeId ?? actingMemberId,
		points: task.completed ? task.pointsValue : -task.pointsValue,
		taskTitle: task.completed ? task.title : `${task.title} (reopened)`,
		occurredOn: mockState.today
	});
}

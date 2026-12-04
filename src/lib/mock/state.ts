import type {
	AvatarTone,
	CalendarEvent,
	Household,
	HouseholdRole,
	Invitation,
	IsoDate,
	Member,
	PointTransaction,
	Task,
	TaskCompletion
} from '#lib/domain/types';
import { TaskError } from '#lib/domain/tasks';
import {
	SAMPLE_ACTIVE_HOUSEHOLD_ID,
	SAMPLE_ALL_HOUSEHOLDS,
	SAMPLE_COMPLETIONS,
	SAMPLE_CURRENT_USER,
	SAMPLE_EVENTS,
	SAMPLE_INVITATIONS,
	SAMPLE_INVITATION_CODES,
	SAMPLE_INVITATION_HOUSEHOLDS,
	SAMPLE_MEMBERS_BY_HOUSEHOLD,
	SAMPLE_PINEWOOD_INVITATION,
	SAMPLE_POINT_TRANSACTIONS,
	SAMPLE_TASKS,
	SAMPLE_TODAY
} from './sample-data';

/**
 * The single in-memory copy of the preview data. Mock data sources read from and write to
 * this object, so a change made on one page is visible on every page that uses a mock
 * source. Nothing is persisted; reloading the browser restores the sample data.
 *
 * On the server this module is shared between requests, so only client-side actions
 * (such as ticking a chore or creating an invitation) should change it. Loads never write.
 */

/** An invitation with its household and, in the mock only, its plaintext code. */
export interface MockInvitation extends Invitation {
	householdId: string;
	/** Mock only. The real server stores a keyed hash and never keeps the plaintext. */
	code: string;
}

/** The person using the preview, as they appear when they join a household. */
export interface MockProfile {
	id: string;
	displayName: string;
	avatarTone: AvatarTone;
}

export interface MockMembership {
	household: Household;
	role: HouseholdRole;
}

export class MockHouseholdState {
	today: IsoDate = SAMPLE_TODAY;
	currentUser: MockProfile = { id: '', displayName: '', avatarTone: 'sage' };
	activeHouseholdId = '';
	/** Every household in the preview, including ones the current user has not joined. */
	households: Household[] = [];
	membersByHousehold: Record<string, Member[]> = {};
	invitations: MockInvitation[] = [];
	tasksByHousehold: Record<string, Task[]> = {};
	transactionsByHousehold: Record<string, PointTransaction[]> = {};
	completions: TaskCompletion[] = [];
	/** Calendar events belong to the sample household only. */
	events: CalendarEvent[] = [];

	constructor() {
		this.reset();
	}

	/** Restores the sample data. Tests use this between cases. */
	reset(): void {
		this.today = SAMPLE_TODAY;
		this.currentUser = {
			id: SAMPLE_CURRENT_USER.id,
			displayName: SAMPLE_CURRENT_USER.displayName,
			avatarTone: 'sage'
		};
		this.activeHouseholdId = SAMPLE_ACTIVE_HOUSEHOLD_ID;
		this.households = SAMPLE_ALL_HOUSEHOLDS.map((household) => ({ ...household }));
		this.membersByHousehold = Object.fromEntries(
			Object.entries(SAMPLE_MEMBERS_BY_HOUSEHOLD).map(([householdId, members]) => [
				householdId,
				members.map((member) => ({ ...member }))
			])
		);
		this.invitations = [...SAMPLE_INVITATIONS, SAMPLE_PINEWOOD_INVITATION].map((invitation) => ({
			...invitation,
			householdId: SAMPLE_INVITATION_HOUSEHOLDS[invitation.id] ?? SAMPLE_ACTIVE_HOUSEHOLD_ID,
			code: SAMPLE_INVITATION_CODES[invitation.id] ?? ''
		}));
		this.tasksByHousehold = {
			[SAMPLE_ACTIVE_HOUSEHOLD_ID]: SAMPLE_TASKS.map((task) => ({ ...task, archivedOn: null }))
		};
		this.transactionsByHousehold = {
			[SAMPLE_ACTIVE_HOUSEHOLD_ID]: SAMPLE_POINT_TRANSACTIONS.map((transaction) => ({
				...transaction
			}))
		};
		this.completions = SAMPLE_COMPLETIONS.map((completion) => ({ ...completion }));
		this.events = SAMPLE_EVENTS.map((event) => ({ ...event }));
		nextPreviewId = 1;
	}

	/** The household the shell and pages are showing. */
	get household(): Household {
		const active = this.households.find((household) => household.id === this.activeHouseholdId);
		if (!active) throw new Error('The active household is missing from the mock state.');
		return active;
	}

	/** Members of the active household. */
	get members(): Member[] {
		return this.membersOf(this.activeHouseholdId);
	}

	/** Every task of the sample household, including archived ones. */
	get tasks(): Task[] {
		return this.allTasksOf(SAMPLE_ACTIVE_HOUSEHOLD_ID);
	}

	/** The sample household's point ledger. */
	get transactions(): PointTransaction[] {
		return this.transactionsOf(SAMPLE_ACTIVE_HOUSEHOLD_ID);
	}

	householdById(householdId: string): Household | undefined {
		return this.households.find((household) => household.id === householdId);
	}

	membersOf(householdId: string): Member[] {
		return this.membersByHousehold[householdId] ?? [];
	}

	roleOf(householdId: string, memberId: string): HouseholdRole | undefined {
		return this.membersOf(householdId).find((member) => member.id === memberId)?.role;
	}

	/** Households the person belongs to, in creation order, with their role in each. */
	membershipsOf(memberId: string): MockMembership[] {
		return this.households.flatMap((household) => {
			const role = this.roleOf(household.id, memberId);
			return role ? [{ household, role }] : [];
		});
	}

	/** Tasks that are not archived, which is what lists and statistics show. */
	tasksOf(householdId: string): Task[] {
		return this.allTasksOf(householdId).filter((task) => !task.archivedOn);
	}

	allTasksOf(householdId: string): Task[] {
		return (this.tasksByHousehold[householdId] ??= []);
	}

	taskById(taskId: string): { task: Task; householdId: string } | undefined {
		for (const [householdId, tasks] of Object.entries(this.tasksByHousehold)) {
			const task = tasks.find((candidate) => candidate.id === taskId);
			if (task) return { task, householdId };
		}
		return undefined;
	}

	transactionsOf(householdId: string): PointTransaction[] {
		return (this.transactionsByHousehold[householdId] ??= []);
	}

	invitationsOf(householdId: string): MockInvitation[] {
		return this.invitations.filter((invitation) => invitation.householdId === householdId);
	}

	/** The completion that currently counts for an occurrence, if any. */
	activeCompletion(taskId: string, occurrenceDate: IsoDate): TaskCompletion | undefined {
		return this.completions.find(
			(completion) =>
				completion.taskId === taskId &&
				completion.occurrenceDate === occurrenceDate &&
				completion.reopenedOn === null
		);
	}

	/** Produces ids for records created during the preview. */
	nextId(prefix: string): string {
		return `preview-${prefix}-${nextPreviewId++}`;
	}
}

let nextPreviewId = 1;

export const mockState = new MockHouseholdState();

/** Restores the sample data. Tests use this between cases. */
export function resetMockState(): void {
	mockState.reset();
}

function requireTask(taskId: string): { task: Task; householdId: string } {
	const found = mockState.taskById(taskId);
	if (!found) throw new TaskError('NOT_FOUND');
	return found;
}

/**
 * Marks the task's current occurrence done and awards its points to the assignee, following
 * the atomic completion rule in docs/database.md section 7. Only one active completion may
 * exist per occurrence, and a completion produces at most one award, so repeating the call
 * cannot award points twice. Returns the points awarded (0 for unassigned or zero-point tasks).
 */
export function completeMockTask(taskId: string, actingMemberId: string): number {
	const { task, householdId } = requireTask(taskId);
	if (task.archivedOn) throw new TaskError('TASK_ARCHIVED');
	const occurrenceDate = task.dueDate;
	if (occurrenceDate > mockState.today) throw new TaskError('OCCURRENCE_IN_FUTURE');
	if (mockState.activeCompletion(taskId, occurrenceDate)) {
		throw new TaskError('ALREADY_COMPLETED');
	}

	const completion: TaskCompletion = {
		id: mockState.nextId('completion'),
		taskId,
		occurrenceDate,
		completedById: actingMemberId,
		completedOn: mockState.today,
		reopenedOn: null,
		reopenedById: null
	};
	mockState.completions.push(completion);
	task.completed = true;

	if (!task.assigneeId || task.pointsValue <= 0) return 0;
	const ledger = mockState.transactionsOf(householdId);
	const alreadyAwarded = ledger.some(
		(entry) => entry.completionId === completion.id && !entry.reversesTransactionId
	);
	if (alreadyAwarded) return 0;
	ledger.push({
		id: mockState.nextId('pt'),
		memberId: task.assigneeId,
		points: task.pointsValue,
		taskTitle: task.title,
		occurredOn: mockState.today,
		completionId: completion.id
	});
	return task.pointsValue;
}

/**
 * Reopens the task's current occurrence and reverses the award it produced, once. Returns the
 * points reversed. Completing the task again later creates a new completion and a new award.
 */
export function reopenMockTask(taskId: string, actingMemberId: string): number {
	const { task, householdId } = requireTask(taskId);
	if (task.archivedOn) throw new TaskError('TASK_ARCHIVED');
	const completion = mockState.activeCompletion(taskId, task.dueDate);
	if (!completion) {
		// Keep the flag honest even if the sample data and the ledger disagree.
		task.completed = false;
		throw new TaskError('NOT_COMPLETED');
	}

	completion.reopenedOn = mockState.today;
	completion.reopenedById = actingMemberId;
	task.completed = false;

	const ledger = mockState.transactionsOf(householdId);
	const award = ledger.find(
		(entry) => entry.completionId === completion.id && !entry.reversesTransactionId
	);
	if (!award) return 0;
	if (ledger.some((entry) => entry.reversesTransactionId === award.id)) return 0;
	ledger.push({
		id: mockState.nextId('pt'),
		memberId: award.memberId,
		points: -award.points,
		taskTitle: `${task.title} (reopened)`,
		occurredOn: mockState.today,
		completionId: completion.id,
		reversesTransactionId: award.id
	});
	return award.points;
}

/** Flips a chore between open and done through the completion rules above. */
export function toggleMockTask(taskId: string, actingMemberId: string): void {
	const { task } = requireTask(taskId);
	if (task.completed) reopenMockTask(taskId, actingMemberId);
	else completeMockTask(taskId, actingMemberId);
}

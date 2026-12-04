import type {
	AvatarTone,
	CalendarEvent,
	Household,
	HouseholdRole,
	Invitation,
	IsoDate,
	Member,
	PointTransaction,
	Task
} from '#lib/domain/types';
import {
	SAMPLE_ACTIVE_HOUSEHOLD_ID,
	SAMPLE_ALL_HOUSEHOLDS,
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
	/** Chores, events, and the point ledger belong to the sample household only. */
	tasks: Task[] = [];
	events: CalendarEvent[] = [];
	transactions: PointTransaction[] = [];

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
		this.tasks = SAMPLE_TASKS.map((task) => ({ ...task }));
		this.events = SAMPLE_EVENTS.map((event) => ({ ...event }));
		this.transactions = SAMPLE_POINT_TRANSACTIONS.map((transaction) => ({ ...transaction }));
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

	tasksOf(householdId: string): Task[] {
		return householdId === SAMPLE_ACTIVE_HOUSEHOLD_ID ? this.tasks : [];
	}

	transactionsOf(householdId: string): PointTransaction[] {
		return householdId === SAMPLE_ACTIVE_HOUSEHOLD_ID ? this.transactions : [];
	}

	invitationsOf(householdId: string): MockInvitation[] {
		return this.invitations.filter((invitation) => invitation.householdId === householdId);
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

/**
 * Flips a chore between open and done and records the matching point award or reversal,
 * mirroring the atomic completion rule in docs/database.md.
 */
export function toggleMockTask(taskId: string, actingMemberId: string): void {
	const task = mockState.tasks.find((candidate) => candidate.id === taskId);
	if (!task) throw new Error(`Chore ${taskId} was not found.`);

	task.completed = !task.completed;
	mockState.transactions.push({
		id: mockState.nextId('pt'),
		memberId: task.assigneeId ?? actingMemberId,
		points: task.completed ? task.pointsValue : -task.pointsValue,
		taskTitle: task.completed ? task.title : `${task.title} (reopened)`,
		occurredOn: mockState.today
	});
}

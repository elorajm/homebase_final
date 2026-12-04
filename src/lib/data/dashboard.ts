import type {
	AvatarTone,
	CalendarEvent,
	Household,
	IsoDate,
	Member,
	Task
} from '#lib/domain/types';

/**
 * The dashboard's data contract. Pages and components depend only on these types and
 * on `DashboardSource`, so the mock implementation can be swapped for a GraphQL client
 * without touching the Svelte files. See `src/lib/data/index.ts` for the active source.
 */

/** Counts for the chore statistics tiles. `total` equals the other three added together. */
export interface ChoreStats {
	total: number;
	/** Open chores due today or later. */
	pending: number;
	completed: number;
	/** Open chores whose due date has passed. */
	overdue: number;
}

export type ActivityKind = 'completed' | 'reopened';

/** One row in the recent activity feed, derived from the household's point ledger. */
export interface ActivityItem {
	id: string;
	kind: ActivityKind;
	memberName: string;
	avatarTone: AvatarTone;
	taskTitle: string;
	/** Points awarded (positive) or reversed (negative). */
	points: number;
	occurredOn: IsoDate;
}

/** A member with their current point total, for the household overview. */
export interface MemberSummary extends Member {
	points: number;
}

export interface DashboardData {
	today: IsoDate;
	household: Household;
	members: MemberSummary[];
	stats: ChoreStats;
	/** Open chores that need attention today: overdue first, then those due today. */
	todaysChores: Task[];
	/** Open chores due after today, soonest first, limited to a handful. */
	upcomingChores: Task[];
	/** How many open chores due after today were left out of `upcomingChores`. */
	upcomingRemaining: number;
	/** The next calendar events from today onwards, soonest first, limited to a handful. */
	upcomingEvents: CalendarEvent[];
	recentActivity: ActivityItem[];
}

/**
 * Lets the preview show the empty and failing states on demand. Real sources ignore it.
 * Open `/dashboard?preview=empty` or `/dashboard?preview=error` to see them.
 */
export type DashboardPreview = 'empty' | 'error';

export const DASHBOARD_PREVIEWS: readonly DashboardPreview[] = ['empty', 'error'];

export function parseDashboardPreview(value: string | null): DashboardPreview | undefined {
	return DASHBOARD_PREVIEWS.find((preview) => preview === value);
}

export interface DashboardQuery {
	householdId: string;
	preview?: DashboardPreview;
}

/** Either the dashboard loaded, or it did not and the page shows an error state. */
export type DashboardResult =
	{ status: 'ok'; data: DashboardData } | { status: 'error'; message: string };

/**
 * Reads and changes dashboard data. A GraphQL implementation would run one query in
 * `load` and one mutation in `toggleTask`, then the page calls `invalidate` to refresh.
 */
export interface DashboardSource {
	load(query: DashboardQuery): Promise<DashboardData>;
	toggleTask(householdId: string, taskId: string, actingMemberId: string): Promise<void>;
}

/** Wraps `source.load` so a failure becomes a value the page can render instead of a crash. */
export async function loadDashboard(
	source: DashboardSource,
	query: DashboardQuery
): Promise<DashboardResult> {
	try {
		return { status: 'ok', data: await source.load(query) };
	} catch (error) {
		const message =
			error instanceof Error && error.message
				? error.message
				: 'The dashboard could not be loaded.';
		return { status: 'error', message };
	}
}

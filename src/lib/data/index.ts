import type { HomeBaseSupabaseClient } from '#lib/supabase/database';
import type { CalendarSource } from './calendar';
import type { DashboardSource } from './dashboard';
import type { HouseholdSource } from './household';
import type { LeaderboardSource } from './leaderboard';
import { createMockCalendarSource } from './mock-calendar-source';
import { createMockDashboardSource } from './mock-dashboard-source';
import { createMockHouseholdSource } from './mock-household-source';
import { createMockLeaderboardSource } from './mock-leaderboard-source';
import { createMockProfileSource } from './mock-profile-source';
import { createMockTaskSource } from './mock-task-source';
import type { ProfileSource } from './profile';
import { createSupabaseCalendarSource } from './supabase/calendar-source';
import { createSupabaseDashboardSource } from './supabase/dashboard-source';
import { createSupabaseHouseholdSource } from './supabase/household-source';
import { createSupabaseLeaderboardSource } from './supabase/leaderboard-source';
import { createSupabaseProfileSource } from './supabase/profile-source';
import { createSupabaseTaskSource } from './supabase/task-source';
import type { TaskSource } from './tasks';

/** Every data source a signed-in page uses. Pages receive this from the `(app)` layout. */
export interface Sources {
	dashboard: DashboardSource;
	household: HouseholdSource;
	task: TaskSource;
	leaderboard: LeaderboardSource;
	profile: ProfileSource;
	calendar: CalendarSource;
}

/** Sources backed by the Supabase project. Used whenever the app is configured. */
export function createSupabaseSources(client: HomeBaseSupabaseClient): Sources {
	return {
		dashboard: createSupabaseDashboardSource(client),
		household: createSupabaseHouseholdSource(client),
		task: createSupabaseTaskSource(client),
		leaderboard: createSupabaseLeaderboardSource(client),
		profile: createSupabaseProfileSource(client),
		calendar: createSupabaseCalendarSource(client)
	};
}

/**
 * Sources backed by the in-memory sample data. Used only when no Supabase configuration is
 * present (the documented sample preview, also used by the end-to-end tests). A configured
 * deployment never falls back to these.
 */
export function createMockSources(): Sources {
	return {
		dashboard: createMockDashboardSource(),
		household: createMockHouseholdSource(),
		task: createMockTaskSource(),
		leaderboard: createMockLeaderboardSource(),
		profile: createMockProfileSource(),
		calendar: createMockCalendarSource()
	};
}

const mockSources = createMockSources();

export function createSources(client: HomeBaseSupabaseClient | null): Sources {
	return client ? createSupabaseSources(client) : mockSources;
}

/** The `invalidate` key that reruns the dashboard load after a change. */
export const DASHBOARD_DEPENDENCY = 'app:dashboard';

/** The `invalidate` key for the household settings page. Household changes also affect the shell. */
export const HOUSEHOLD_DEPENDENCY = 'app:household';

/** The `invalidate` key for the task list. Completions also change the dashboard and leaderboard. */
export const TASKS_DEPENDENCY = 'app:tasks';

/** The `invalidate` key for the calendar. Real-time changes and saves rerun its load. */
export const CALENDAR_DEPENDENCY = 'app:calendar';

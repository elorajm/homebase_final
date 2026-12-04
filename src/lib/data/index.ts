import type { DashboardSource } from './dashboard';
import type { HouseholdSource } from './household';
import type { LeaderboardSource } from './leaderboard';
import { createMockDashboardSource } from './mock-dashboard-source';
import { createMockHouseholdSource } from './mock-household-source';
import { createMockLeaderboardSource } from './mock-leaderboard-source';
import { createMockTaskSource } from './mock-task-source';
import type { TaskSource } from './tasks';

/**
 * The data sources the pages use. Today every source is backed by the shared mock state.
 * To connect Supabase later, build the client sources here and leave the pages unchanged.
 */
export const dashboardSource: DashboardSource = createMockDashboardSource();
export const householdSource: HouseholdSource = createMockHouseholdSource();
export const taskSource: TaskSource = createMockTaskSource();
export const leaderboardSource: LeaderboardSource = createMockLeaderboardSource();

/** The `invalidate` key that reruns the dashboard load after a change. */
export const DASHBOARD_DEPENDENCY = 'app:dashboard';

/** The `invalidate` key for the household settings page. Household changes also affect the shell. */
export const HOUSEHOLD_DEPENDENCY = 'app:household';

/** The `invalidate` key for the task list. Completions also change the dashboard and leaderboard. */
export const TASKS_DEPENDENCY = 'app:tasks';

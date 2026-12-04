import type { DashboardSource } from './dashboard';
import type { HouseholdSource } from './household';
import { createMockDashboardSource } from './mock-dashboard-source';
import { createMockHouseholdSource } from './mock-household-source';

/**
 * The data sources the pages use. Today every source is backed by the shared mock state.
 * To connect GraphQL later, build the client sources here and leave the pages unchanged.
 */
export const dashboardSource: DashboardSource = createMockDashboardSource();
export const householdSource: HouseholdSource = createMockHouseholdSource();

/** The `invalidate` key that reruns the dashboard load after a change. */
export const DASHBOARD_DEPENDENCY = 'app:dashboard';

/** The `invalidate` key for the household settings page. Household changes also affect the shell. */
export const HOUSEHOLD_DEPENDENCY = 'app:household';

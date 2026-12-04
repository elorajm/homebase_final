import type { DashboardSource } from './dashboard';
import { createMockDashboardSource } from './mock-dashboard-source';

/**
 * The data sources the pages use. Today every source is backed by the shared mock state.
 * To connect GraphQL later, build the client source here and leave the pages unchanged.
 */
export const dashboardSource: DashboardSource = createMockDashboardSource();

/** The `invalidate` key that reruns the dashboard load after a change. */
export const DASHBOARD_DEPENDENCY = 'app:dashboard';

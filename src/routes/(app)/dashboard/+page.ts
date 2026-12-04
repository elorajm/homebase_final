import type { PageLoad } from './$types';
import { DASHBOARD_DEPENDENCY, dashboardSource } from '#lib/data';
import { loadDashboard, parseDashboardPreview } from '#lib/data/dashboard';

/**
 * Loads the dashboard through the active data source. The page re-runs this load by
 * calling `invalidate(DASHBOARD_DEPENDENCY)` after a chore is toggled, which is the same
 * flow a GraphQL mutation followed by a refetch would use.
 */
export const load: PageLoad = async ({ parent, url, depends }) => {
	depends(DASHBOARD_DEPENDENCY);
	const { currentUser, activeHouseholdId } = await parent();

	const dashboard = await loadDashboard(dashboardSource, {
		householdId: activeHouseholdId,
		preview: parseDashboardPreview(url.searchParams.get('preview'))
	});

	return { currentUser, householdId: activeHouseholdId, dashboard };
};

import type { PageLoad } from './$types';
import { DASHBOARD_DEPENDENCY } from '#lib/data';
import { loadDashboard, parseDashboardPreview, type DashboardResult } from '#lib/data/dashboard';

/**
 * Loads the dashboard through the active data source. The page re-runs this load by
 * calling `invalidate(DASHBOARD_DEPENDENCY)` after a chore is toggled.
 */
export const load: PageLoad = async ({ parent, url, depends }) => {
	depends(DASHBOARD_DEPENDENCY);
	const { currentUser, activeHouseholdId, sources } = await parent();

	const dashboard: DashboardResult = activeHouseholdId
		? await loadDashboard(sources.dashboard, {
				householdId: activeHouseholdId,
				preview: parseDashboardPreview(url.searchParams.get('preview'))
			})
		: { status: 'error', message: 'No household yet.' };

	return {
		currentUser,
		householdId: activeHouseholdId ?? '',
		needsHousehold: activeHouseholdId === null,
		dashboard
	};
};

import type { PageLoad } from './$types';
import { TASKS_DEPENDENCY, taskSource } from '#lib/data';
import { toResult } from '#lib/data/result';

/**
 * Loads the active household's tasks through the task data source. After any change the page
 * calls `invalidateAll`, because completions also change the dashboard and the leaderboard.
 */
export const load: PageLoad = async ({ parent, depends }) => {
	depends(TASKS_DEPENDENCY);
	const { currentUser, activeHouseholdId } = await parent();

	const list = await toResult(
		taskSource.load({ householdId: activeHouseholdId, memberId: currentUser.id }),
		'The task list could not be loaded.'
	);

	return { currentUser, list };
};

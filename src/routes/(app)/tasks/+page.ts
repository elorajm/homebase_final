import type { PageLoad } from './$types';
import { TASKS_DEPENDENCY } from '#lib/data';
import { toResult, type DataResult } from '#lib/data/result';
import type { TaskListData } from '#lib/data/tasks';

/**
 * Loads the active household's tasks through the task data source. After any change the page
 * calls `invalidateAll`, because completions also change the dashboard and the leaderboard.
 */
export const load: PageLoad = async ({ parent, depends }) => {
	depends(TASKS_DEPENDENCY);
	const { currentUser, activeHouseholdId, sources } = await parent();

	const list: DataResult<TaskListData> = activeHouseholdId
		? await toResult(
				sources.task.load({ householdId: activeHouseholdId, memberId: currentUser.id }),
				'The task list could not be loaded.'
			)
		: { status: 'error', message: 'No household yet.' };

	return { currentUser, needsHousehold: activeHouseholdId === null, list };
};

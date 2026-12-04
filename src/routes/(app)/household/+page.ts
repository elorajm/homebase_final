import type { PageLoad } from './$types';
import { HOUSEHOLD_DEPENDENCY, householdSource } from '#lib/data';
import { toResult } from '#lib/data/result';
import { SAMPLE_JOIN_CODE } from '#lib/mock/sample-data';

/**
 * Loads the active household's settings through the household data source. After any
 * change the page calls `invalidateAll`, because membership changes also move the shell.
 */
export const load: PageLoad = async ({ parent, depends }) => {
	depends(HOUSEHOLD_DEPENDENCY);
	const { currentUser, activeHouseholdId } = await parent();

	const settings = await toResult(
		householdSource.load({ householdId: activeHouseholdId, memberId: currentUser.id }),
		'The household could not be loaded.'
	);

	return { currentUser, settings, joinHint: SAMPLE_JOIN_CODE };
};

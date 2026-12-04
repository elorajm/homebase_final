import type { PageLoad } from './$types';
import { HOUSEHOLD_DEPENDENCY } from '#lib/data';
import { toResult, type DataResult } from '#lib/data/result';
import type { HouseholdSettingsData } from '#lib/data/household';
import { SAMPLE_JOIN_CODE } from '#lib/mock/sample-data';

/**
 * Loads the active household's settings through the household data source. After any
 * change the page calls `invalidateAll`, because membership changes also move the shell.
 * Without a household yet, the page shows only the create and join options.
 */
export const load: PageLoad = async ({ parent, depends }) => {
	depends(HOUSEHOLD_DEPENDENCY);
	const { currentUser, activeHouseholdId, sources, supabase } = await parent();

	const settings: DataResult<HouseholdSettingsData> = activeHouseholdId
		? await toResult(
				sources.household.load({ householdId: activeHouseholdId, memberId: currentUser.id }),
				'The household could not be loaded.'
			)
		: { status: 'error', message: 'No household yet.' };

	return {
		currentUser,
		needsHousehold: activeHouseholdId === null,
		settings,
		// The sample join code only exists in the preview data.
		joinHint: supabase ? undefined : SAMPLE_JOIN_CODE
	};
};

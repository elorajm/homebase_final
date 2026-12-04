import type { LayoutLoad } from './$types';
import {
	SAMPLE_ACTIVE_HOUSEHOLD_ID,
	SAMPLE_CURRENT_USER,
	SAMPLE_HOUSEHOLDS
} from '#lib/mock/sample-data';

/**
 * The signed-in person's name and email come from the verified session when Supabase is connected.
 * Households and the rest of the data are still sample data until the database features are built.
 */
export const load: LayoutLoad = async ({ parent }) => {
	const { authUser } = await parent();
	const sampleHousehold = SAMPLE_HOUSEHOLDS.find(
		(household) => household.id === SAMPLE_ACTIVE_HOUSEHOLD_ID
	);

	const currentUser = authUser
		? { ...SAMPLE_CURRENT_USER, displayName: authUser.displayName, email: authUser.email }
		: SAMPLE_CURRENT_USER;

	return {
		currentUser,
		households: SAMPLE_HOUSEHOLDS,
		activeHouseholdId: SAMPLE_ACTIVE_HOUSEHOLD_ID,
		dataNote: `Pages show sample data for ${sampleHousehold?.name ?? 'your household'}.`
	};
};

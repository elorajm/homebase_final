import type { LayoutLoad } from './$types';
import { HOUSEHOLD_DEPENDENCY, householdSource } from '#lib/data';
import { SAMPLE_CURRENT_USER } from '#lib/mock/sample-data';

/**
 * The signed-in person's name and email come from the verified session when Supabase is connected.
 * Households come from the household data source, so creating, joining, switching, or leaving a
 * household on the settings page is reflected in the shell after `invalidateAll`.
 */
export const load: LayoutLoad = async ({ parent, depends }) => {
	depends(HOUSEHOLD_DEPENDENCY);
	const { authUser } = await parent();

	const currentUser = authUser
		? { ...SAMPLE_CURRENT_USER, displayName: authUser.displayName, email: authUser.email }
		: SAMPLE_CURRENT_USER;

	const shell = await householdSource.listMemberships(currentUser.id);
	const households = shell.memberships.map((membership) => membership.household);
	const active =
		households.find((household) => household.id === shell.activeHouseholdId) ?? households[0];

	return {
		currentUser,
		households,
		activeHouseholdId: active?.id ?? shell.activeHouseholdId,
		dataNote: `Pages show sample data for ${active?.name ?? 'your household'}.`
	};
};

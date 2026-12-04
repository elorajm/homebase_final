import type { LayoutLoad } from './$types';
import { HOUSEHOLD_DEPENDENCY } from '#lib/data';
import type { CurrentUser } from '#lib/domain/types';
import { SAMPLE_CURRENT_USER } from '#lib/mock/sample-data';

/**
 * The signed-in person and their households, from the active data sources. With Supabase
 * configured, the person comes from the verified session and their profile, and households
 * come from the database. Without configuration, the sample preview person is used.
 * `activeHouseholdId` is null until the person creates or joins a household.
 */
export const load: LayoutLoad = async ({ parent, depends }) => {
	depends(HOUSEHOLD_DEPENDENCY);
	const { authUser, sources, supabase } = await parent();

	let currentUser: CurrentUser = SAMPLE_CURRENT_USER;
	if (supabase && authUser) {
		let memberSince = SAMPLE_CURRENT_USER.memberSince;
		let displayName = authUser.displayName;
		try {
			const profile = await sources.profile.load(authUser.id);
			memberSince = profile.memberSince;
			displayName = profile.displayName;
		} catch {
			// The profile trigger creates the row at sign-up; until it exists the session name is used.
		}
		currentUser = {
			id: authUser.id,
			displayName,
			email: authUser.email,
			timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
			memberSince
		};
	} else if (authUser) {
		currentUser = {
			...SAMPLE_CURRENT_USER,
			displayName: authUser.displayName,
			email: authUser.email
		};
	}

	const shell = await sources.household.listMemberships(currentUser.id);
	const households = shell.memberships.map((membership) => membership.household);
	const active =
		households.find((household) => household.id === shell.activeHouseholdId) ?? households[0];

	return {
		currentUser,
		households,
		activeHouseholdId: active?.id ?? null,
		dataNote: supabase
			? active
				? `Showing ${active.name}.`
				: 'Create or join a household to get started.'
			: `Pages show sample data for ${active?.name ?? 'your household'}.`
	};
};

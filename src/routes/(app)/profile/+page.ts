import type { PageLoad } from './$types';
import { toResult } from '#lib/data/result';

/** The person's profile and the households they belong to. */
export const load: PageLoad = async ({ parent }) => {
	const { currentUser, households, activeHouseholdId, sources } = await parent();

	const profile = await toResult(
		sources.profile.load(currentUser.id),
		'Your profile could not be loaded.'
	);

	return { currentUser, households, activeHouseholdId, profile };
};

import type { PageLoad } from './$types';
import {
	SAMPLE_ACTIVE_HOUSEHOLD,
	SAMPLE_INVITATIONS,
	SAMPLE_MEMBERS,
	SAMPLE_TODAY
} from '#lib/mock/sample-data';

export const load: PageLoad = async ({ parent }) => {
	const { currentUser } = await parent();

	return {
		today: SAMPLE_TODAY,
		household: SAMPLE_ACTIVE_HOUSEHOLD,
		currentUser,
		members: SAMPLE_MEMBERS,
		invitations: SAMPLE_INVITATIONS
	};
};

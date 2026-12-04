import type { PageLoad } from './$types';
import { SAMPLE_MEMBERS, SAMPLE_POINT_TRANSACTIONS } from '#lib/mock/sample-data';

export const load: PageLoad = async ({ parent }) => {
	const { currentUser } = await parent();

	return {
		currentUser,
		members: SAMPLE_MEMBERS,
		transactions: SAMPLE_POINT_TRANSACTIONS
	};
};

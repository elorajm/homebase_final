import type { PageLoad } from './$types';
import { SAMPLE_HOUSEHOLDS } from '#lib/mock/sample-data';

export const load: PageLoad = async ({ parent }) => {
	const { currentUser } = await parent();

	return {
		currentUser,
		households: SAMPLE_HOUSEHOLDS
	};
};
